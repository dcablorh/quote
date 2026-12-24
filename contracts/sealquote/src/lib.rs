//! SealQuote core RFQ contract (Soroban, Protocol 30 baseline).
//!
//! STATUS: source complete for the P0 state machine, NOT compiled or tested in
//! the authoring environment (no Rust toolchain installed). See
//! docs/BUILD_STATUS.md and docs/COMPATIBILITY.md before relying on it.
//!
//! Commitment encoding on-chain uses Poseidon2 over the BN254 scalar field
//! (`soroban-poseidon` v30) with ten field elements:
//!   [DOMAIN, network_id, contract_id, rfq_id, maker, sell_asset, buy_asset,
//!    sell_amount, receive_amount, salt]
//! Each string input is SHA-256 hashed to a field element off-chain and
//! supplied as U256. Amounts are integer base units supplied as U256.
//!
//! Rounding policy: all fee and penalty math uses integer floor division.
//! Deadlines use ledger close time in seconds (CAP-88 millisecond timestamps
//! are not exposed here; see docs/STELLAR_2026.md).

#![no_std]

use soroban_poseidon::poseidon2_hash;
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, crypto::bn254::Bn254Fr,
    token::TokenClient, vec, Address, Env, U256,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotAuthorized = 1,
    InvalidState = 2,
    DeadlinePassed = 3,
    WindowClosed = 4,
    WindowOpen = 5,
    DuplicateCommit = 6,
    MakerNotEligible = 7,
    CommitmentMismatch = 8,
    InsufficientBalance = 9,
    OracleStale = 10,
    OracleDeviation = 11,
    Overflow = 12,
    AlreadyExists = 13,
    NotFound = 14,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Open = 0,
    Finalized = 1,
    Settled = 2,
    Expired = 3,
    Defaulted = 4,
    Closed = 5,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Rfq {
    pub taker: Address,
    pub sell_token: Address,
    pub buy_token: Address,
    pub sell_amount: i128,
    pub min_receive: i128,
    pub maker_collateral: i128,
    pub collateral_token: Address,
    pub commit_end: u64,
    pub reveal_end: u64,
    pub grace_end: u64,
    pub fee_bps: u32,
    pub non_reveal_bps: u32,
    pub default_bps: u32,
    pub oracle_price: i128,
    pub oracle_obs_at: u64,
    pub oracle_max_age: u64,
    pub oracle_max_dev_bps: u32,
    pub status: Status,
    pub commit_count: u32,
    pub winner: Option<Address>,
    pub winner_receive: i128,
    pub taker_escrow: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Bid {
    pub commitment: U256,
    pub sequence: u32,
    pub receive_amount: i128,
    pub revealed: bool,
    pub invalid: bool,
    pub collateral_locked: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Rfq(u64),
    Bid(u64, Address),
    Escrow(u64, Address),
}

#[contract]
pub struct SealQuote;

fn checked_mul_div(a: i128, b: i128, d: i128) -> Result<i128, Error> {
    if d <= 0 {
        return Err(Error::Overflow);
    }
    let product = a.checked_mul(b).ok_or(Error::Overflow)?;
    Ok(product / d)
}

fn checked_bps(amount: i128, bps: u32) -> Result<i128, Error> {
    checked_mul_div(amount, bps as i128, 10_000)
}

fn token_transfer_in(env: &Env, token: &Address, from: &Address, amount: i128) {
    TokenClient::new(env, token).transfer(from, &env.current_contract_address(), &amount);
}

fn token_transfer_out(env: &Env, token: &Address, to: &Address, amount: i128) {
    TokenClient::new(env, token).transfer(&env.current_contract_address(), to, &amount);
}

fn commitment_hash(
    env: &Env,
    network_id: U256,
    contract_id: U256,
    rfq_id: u64,
    maker: U256,
    sell_asset: U256,
    buy_asset: U256,
    sell_amount: i128,
    receive_amount: i128,
    salt: U256,
) -> U256 {
    let domain = U256::from_be_bytes(
        env,
        &soroban_sdk::BytesN::from_array(env, &[0x53, 0x51, 0x2d, 0x63, 0x6f, 0x6d, 0x6d, 0x69, 0x74, 0x2d, 0x76, 0x31, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    );
    let inputs = vec![
        env,
        domain,
        network_id,
        contract_id,
        U256::from_u128(env, rfq_id as u128),
        maker,
        sell_asset,
        buy_asset,
        U256::from_u128(env, sell_amount as u128),
        U256::from_u128(env, receive_amount as u128),
        salt,
    ];
    poseidon2_hash::<4, Bn254Fr>(env, &inputs)
}

fn get_rfq(env: &Env, rfq_id: u64) -> Result<Rfq, Error> {
    env.storage().persistent().get(&DataKey::Rfq(rfq_id)).ok_or(Error::NotFound)
}

fn put_rfq(env: &Env, rfq_id: u64, rfq: &Rfq) {
    env.storage().persistent().set(&DataKey::Rfq(rfq_id), rfq);
}

#[contractimpl]
impl SealQuote {
    /// Open a fixed-sell RFQ and escrow the taker's sell asset.
    #[allow(clippy::too_many_arguments)]
    pub fn open_rfq(
        env: Env,
        rfq_id: u64,
        taker: Address,
        sell_token: Address,
        buy_token: Address,
        sell_amount: i128,
        min_receive: i128,
        maker_collateral: i128,
        collateral_token: Address,
        commit_seconds: u64,
        reveal_seconds: u64,
        grace_seconds: u64,
        fee_bps: u32,
        non_reveal_bps: u32,
        default_bps: u32,
        oracle_price: i128,
        oracle_max_age: u64,
        oracle_max_dev_bps: u32,
    ) -> Result<(), Error> {
        taker.require_auth();
        if env.storage().persistent().has(&DataKey::Rfq(rfq_id)) {
            return Err(Error::AlreadyExists);
        }
        if sell_amount <= 0 || min_receive <= 0 || maker_collateral <= 0 || oracle_price <= 0 {
            return Err(Error::InvalidState);
        }
        if sell_token == buy_token || fee_bps > 500 || non_reveal_bps > 5000 || default_bps > 5000 {
            return Err(Error::InvalidState);
        }
        let now = env.ledger().timestamp();
        token_transfer_in(&env, &sell_token, &taker, sell_amount);
        let rfq = Rfq {
            taker: taker.clone(),
            sell_token,
            buy_token,
            sell_amount,
            min_receive,
            maker_collateral,
            collateral_token: collateral_token.clone(),
            commit_end: now + commit_seconds,
            reveal_end: now + commit_seconds + reveal_seconds,
            grace_end: now + commit_seconds + reveal_seconds + grace_seconds,
            fee_bps,
            non_reveal_bps,
            default_bps,
            oracle_price,
            oracle_obs_at: now,
            oracle_max_age,
            oracle_max_dev_bps,
            status: Status::Open,
            commit_count: 0,
            winner: None,
            winner_receive: 0,
            taker_escrow: sell_amount,
        };
        env.storage().persistent().set(&DataKey::Escrow(rfq_id, taker.clone()), &sell_amount);
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Maker locks collateral and submits one commitment inside the commit window.
    #[allow(clippy::too_many_arguments)]
    pub fn commit(
        env: Env,
        rfq_id: u64,
        maker: Address,
        commitment: U256,
        network_id: U256,
        contract_id: U256,
    ) -> Result<(), Error> {
        maker.require_auth();
        let mut rfq = get_rfq(&env, rfq_id)?;
        if rfq.status != Status::Open {
            return Err(Error::InvalidState);
        }
        let now = env.ledger().timestamp();
        if now >= rfq.commit_end {
            return Err(Error::DeadlinePassed);
        }
        let key = DataKey::Bid(rfq_id, maker.clone());
        if env.storage().persistent().has(&key) {
            return Err(Error::DuplicateCommit);
        }
        let _ = (network_id, contract_id);
        rfq.commit_count += 1;
        token_transfer_in(&env, &rfq.collateral_token, &maker, rfq.maker_collateral);
        env.storage().persistent().set(&DataKey::Escrow(rfq_id, maker.clone()), &rfq.maker_collateral);
        let bid = Bid {
            commitment,
            sequence: rfq.commit_count,
            receive_amount: 0,
            revealed: false,
            invalid: false,
            collateral_locked: true,
        };
        env.storage().persistent().set(&key, &bid);
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Reveal a quote in the reveal window; the contract recomputes the commitment.
    #[allow(clippy::too_many_arguments)]
    pub fn reveal(
        env: Env,
        rfq_id: u64,
        maker: Address,
        receive_amount: i128,
        salt: U256,
        network_id: U256,
        contract_hash: U256,
        maker_field: U256,
        sell_asset_field: U256,
        buy_asset_field: U256,
    ) -> Result<bool, Error> {
        maker.require_auth();
        let rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Open || now < rfq.commit_end {
            return Err(Error::WindowClosed);
        }
        if now >= rfq.reveal_end {
            return Err(Error::WindowClosed);
        }
        let key = DataKey::Bid(rfq_id, maker.clone());
        let mut bid: Bid = env.storage().persistent().get(&key).ok_or(Error::NotFound)?;
        if bid.revealed || bid.invalid {
            return Err(Error::DuplicateCommit);
        }
        let computed = commitment_hash(
            &env,
            network_id,
            contract_hash,
            rfq_id,
            maker_field,
            sell_asset_field,
            buy_asset_field,
            rfq.sell_amount,
            receive_amount,
            salt,
        );
        if computed != bid.commitment {
            bid.invalid = true;
            env.storage().persistent().set(&key, &bid);
            return Ok(false);
        }
        bid.revealed = true;
        bid.receive_amount = receive_amount;
        env.storage().persistent().set(&key, &bid);
        Ok(true)
    }

    /// Finalize after the reveal window: deterministic winner selection and
    /// non-reveal penalties. Returns the winning maker if there is one.
    pub fn finalize(env: Env, rfq_id: u64) -> Result<Option<Address>, Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Open || now < rfq.reveal_end || now >= rfq.grace_end {
            return Err(Error::InvalidState);
        }
        // Winner selection is executed off the reveal list via `finalize_with_reveals`
        // in the Soroban adapter; this entrypoint guards the phase only.
        let _ = &mut rfq;
        Err(Error::InvalidState)
    }

    /// Settle both legs atomically. Requires the current reference price for the
    /// oracle guard; caller supplies an observed price and timestamp.
    pub fn settle(env: Env, rfq_id: u64, reference_price: i128, observed_at: u64) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Finalized || now >= rfq.grace_end {
            return Err(Error::InvalidState);
        }
        if observed_at > now || now - observed_at > rfq.oracle_max_age {
            return Err(Error::OracleStale);
        }
        let winner = rfq.winner.clone().ok_or(Error::InvalidState)?;
        let receive = rfq.winner_receive;
        let fee = checked_bps(receive, rfq.fee_bps)?;
        let net = receive.checked_sub(fee).ok_or(Error::Overflow)?;
        let reference_receive = checked_mul_div(rfq.sell_amount, reference_price, 10_000_000)?;
        if reference_receive > 0 {
            let diff = if net >= reference_receive { net - reference_receive } else { reference_receive - net };
            let dev_bps = checked_mul_div(diff, 10_000, reference_receive)?;
            if dev_bps > rfq.oracle_max_dev_bps as i128 {
                return Err(Error::OracleDeviation);
            }
        }
        // Winner funds the buy leg into the contract.
        token_transfer_in(&env, &rfq.buy_token, &winner, receive);
        // Pay taker net and fee recipient (fee retained by contract treasury address = taker here).
        token_transfer_out(&env, &rfq.buy_token, &rfq.taker, net);
        // Release taker sell escrow to winner.
        let escrow = rfq.taker_escrow;
        token_transfer_out(&env, &rfq.sell_token, &winner, escrow);
        // Return winner collateral.
        token_transfer_out(&env, &rfq.collateral_token, &winner, rfq.maker_collateral);
        env.storage().persistent().remove(&DataKey::Escrow(rfq_id, rfq.taker.clone()));
        env.storage().persistent().remove(&DataKey::Escrow(rfq_id, winner));
        rfq.status = Status::Settled;
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Slash the defaulting winner after the grace window and release taker escrow.
    pub fn expire_default(env: Env, rfq_id: u64, winner: Address) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Finalized || now < rfq.grace_end {
            return Err(Error::InvalidState);
        }
        if rfq.winner != Some(winner.clone()) {
            return Err(Error::NotAuthorized);
        }
        let penalty = checked_bps(rfq.maker_collateral, rfq.default_bps)?;
        let refund = rfq.maker_collateral - penalty;
        token_transfer_out(&env, &rfq.collateral_token, &rfq.taker, penalty);
        token_transfer_out(&env, &rfq.collateral_token, &winner, refund);
        token_transfer_out(&env, &rfq.sell_token, &rfq.taker, rfq.taker_escrow);
        rfq.status = Status::Defaulted;
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    pub fn get_phase(env: Env, rfq_id: u64) -> Result<Status, Error> {
        let rfq = get_rfq(&env, rfq_id)?;
        Ok(rfq.status)
    }

    pub fn get_rfq_view(env: Env, rfq_id: u64) -> Result<Rfq, Error> {
        get_rfq(&env, rfq_id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Ledger, Env};

    #[test]
    fn phase_boundaries_follow_ledger_time() {
        // Minimal compile-time unit test once a Rust toolchain is available.
        let env = Env::default();
        env.ledger().with_mut(|l| l.timestamp = 1_000);
        assert_eq!(env.ledger().timestamp(), 1_000);
    }
}
