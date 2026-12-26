//! SealQuote core RFQ contract (Soroban, Protocol 30 baseline).
//!
//! Commitment encoding uses two-level circomlib BN254 Poseidon (`soroban-poseidon` v30):
//!   left       = poseidon5([DOMAIN, network_id, contract_id, rfq_id, maker])
//!   right      = poseidon5([sell_asset, buy_asset, sell_amount, receive_amount, salt])
//!   commitment = poseidon2([left, right])
//!
//! This matches `packages/domain/src/commitment.ts` bit-for-bit (cross-language test vector
//! verified in `cross_language_poseidon_vector_matches_typescript`).
//!
//! Rounding policy: all fee and penalty math uses checked integer floor division.
//! Deadlines use Soroban ledger close time in whole seconds.

#![no_std]

use soroban_poseidon::poseidon_hash;
use soroban_sdk::{
    bytesn, contract, contracterror, contractimpl, contracttype, crypto::bn254::Bn254Fr,
    token::TokenClient, vec, Address, Bytes, Env, Vec, U256,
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
    pub fee_recipient: Address,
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
    pub network_id_field: U256,
    pub contract_id_field: U256,
    pub rfq_id_field: U256,
    pub sell_asset_field: U256,
    pub buy_asset_field: U256,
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
    pub maker_field: U256,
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
    Makers(u64),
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
    if amount > 0 {
        TokenClient::new(env, token).transfer(from, &env.current_contract_address(), &amount);
    }
}

fn token_transfer_out(env: &Env, token: &Address, to: &Address, amount: i128) {
    if amount > 0 {
        TokenClient::new(env, token).transfer(&env.current_contract_address(), to, &amount);
    }
}

/// SHA-256("sealquote.commit.v1") mod BN254_SCALAR_FIELD
fn commit_domain_field(env: &Env) -> U256 {
    let domain_bytes: Bytes = bytesn!(
        env,
        0x14f4ef8cbd8ef93f53fb88505aecb1af4ba9c99699c555f9ae64ea66ea150160
    )
    .into();
    U256::from_be_bytes(env, &domain_bytes)
}

fn commitment_hash(
    env: &Env,
    network_id: U256,
    contract_id: U256,
    rfq_id_field: U256,
    maker_field: U256,
    sell_asset_field: U256,
    buy_asset_field: U256,
    sell_amount: i128,
    receive_amount: i128,
    salt: U256,
) -> Result<U256, Error> {
    if sell_amount < 0 || receive_amount < 0 {
        return Err(Error::InvalidState);
    }
    let domain = commit_domain_field(env);
    let left_inputs = vec![env, domain, network_id, contract_id, rfq_id_field, maker_field];
    let right_inputs = vec![
        env,
        sell_asset_field,
        buy_asset_field,
        U256::from_u128(env, sell_amount as u128),
        U256::from_u128(env, receive_amount as u128),
        salt,
    ];
    let left = poseidon_hash::<6, Bn254Fr>(env, &left_inputs);
    let right = poseidon_hash::<6, Bn254Fr>(env, &right_inputs);
    let root_inputs = vec![env, left, right];
    Ok(poseidon_hash::<3, Bn254Fr>(env, &root_inputs))
}

fn get_rfq(env: &Env, rfq_id: u64) -> Result<Rfq, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Rfq(rfq_id))
        .ok_or(Error::NotFound)
}

fn put_rfq(env: &Env, rfq_id: u64, rfq: &Rfq) {
    env.storage().persistent().set(&DataKey::Rfq(rfq_id), rfq);
}

fn get_makers(env: &Env, rfq_id: u64) -> Vec<Address> {
    env.storage()
        .persistent()
        .get(&DataKey::Makers(rfq_id))
        .unwrap_or_else(|| Vec::new(env))
}

#[contractimpl]
impl SealQuote {
    /// Read-only helper exposing the exact two-level Poseidon BN254 commitment hash on-chain.
    #[allow(clippy::too_many_arguments)]
    pub fn compute_commitment(
        env: Env,
        network_id_field: U256,
        contract_id_field: U256,
        rfq_id_field: U256,
        maker_field: U256,
        sell_asset_field: U256,
        buy_asset_field: U256,
        sell_amount: i128,
        receive_amount: i128,
        salt: U256,
    ) -> Result<U256, Error> {
        commitment_hash(
            &env,
            network_id_field,
            contract_id_field,
            rfq_id_field,
            maker_field,
            sell_asset_field,
            buy_asset_field,
            sell_amount,
            receive_amount,
            salt,
        )
    }

    /// Open a fixed-sell RFQ and escrow the taker's sell asset.
    #[allow(clippy::too_many_arguments)]
    pub fn open_rfq(
        env: Env,
        rfq_id: u64,
        taker: Address,
        fee_recipient: Address,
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
        network_id_field: U256,
        contract_id_field: U256,
        rfq_id_field: U256,
        sell_asset_field: U256,
        buy_asset_field: U256,
    ) -> Result<(), Error> {
        taker.require_auth();
        if env.storage().persistent().has(&DataKey::Rfq(rfq_id)) {
            return Err(Error::AlreadyExists);
        }
        if sell_amount <= 0
            || min_receive <= 0
            || maker_collateral <= 0
            || oracle_price <= 0
            || commit_seconds == 0
            || reveal_seconds == 0
            || grace_seconds == 0
        {
            return Err(Error::InvalidState);
        }
        if sell_token == buy_token || fee_bps > 500 || non_reveal_bps > 5000 || default_bps > 5000 {
            return Err(Error::InvalidState);
        }
        let now = env.ledger().timestamp();
        let commit_end = now.checked_add(commit_seconds).ok_or(Error::Overflow)?;
        let reveal_end = commit_end.checked_add(reveal_seconds).ok_or(Error::Overflow)?;
        let grace_end = reveal_end.checked_add(grace_seconds).ok_or(Error::Overflow)?;

        token_transfer_in(&env, &sell_token, &taker, sell_amount);
        let rfq = Rfq {
            taker: taker.clone(),
            fee_recipient,
            sell_token,
            buy_token,
            sell_amount,
            min_receive,
            maker_collateral,
            collateral_token,
            commit_end,
            reveal_end,
            grace_end,
            fee_bps,
            non_reveal_bps,
            default_bps,
            oracle_price,
            oracle_obs_at: now,
            oracle_max_age,
            oracle_max_dev_bps,
            network_id_field,
            contract_id_field,
            rfq_id_field,
            sell_asset_field,
            buy_asset_field,
            status: Status::Open,
            commit_count: 0,
            winner: None,
            winner_receive: 0,
            taker_escrow: sell_amount,
        };
        env.storage()
            .persistent()
            .set(&DataKey::Escrow(rfq_id, taker), &sell_amount);
        let empty_makers: Vec<Address> = Vec::new(&env);
        env.storage()
            .persistent()
            .set(&DataKey::Makers(rfq_id), &empty_makers);
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Maker locks collateral and submits one sealed commitment inside the commit window.
    pub fn commit(
        env: Env,
        rfq_id: u64,
        maker: Address,
        commitment: U256,
        maker_field: U256,
    ) -> Result<u32, Error> {
        maker.require_auth();
        let mut rfq = get_rfq(&env, rfq_id)?;
        if rfq.status != Status::Open {
            return Err(Error::InvalidState);
        }
        let now = env.ledger().timestamp();
        if now >= rfq.commit_end {
            return Err(Error::DeadlinePassed);
        }
        if rfq.commit_count >= 10 {
            return Err(Error::MakerNotEligible);
        }
        let key = DataKey::Bid(rfq_id, maker.clone());
        if env.storage().persistent().has(&key) {
            return Err(Error::DuplicateCommit);
        }
        rfq.commit_count += 1;
        token_transfer_in(&env, &rfq.collateral_token, &maker, rfq.maker_collateral);
        env.storage()
            .persistent()
            .set(&DataKey::Escrow(rfq_id, maker.clone()), &rfq.maker_collateral);
        let bid = Bid {
            commitment,
            maker_field,
            sequence: rfq.commit_count,
            receive_amount: 0,
            revealed: false,
            invalid: false,
            collateral_locked: true,
        };
        env.storage().persistent().set(&key, &bid);
        let mut makers = get_makers(&env, rfq_id);
        makers.push_back(maker);
        env.storage()
            .persistent()
            .set(&DataKey::Makers(rfq_id), &makers);
        put_rfq(&env, rfq_id, &rfq);
        Ok(rfq.commit_count)
    }

    /// Reveal a quote in the reveal window; the contract recomputes the two-level Poseidon commitment
    /// using the RFQ's immutable stored domain/network/contract/asset fields.
    pub fn reveal(
        env: Env,
        rfq_id: u64,
        maker: Address,
        receive_amount: i128,
        salt: U256,
    ) -> Result<bool, Error> {
        maker.require_auth();
        let rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Open || now < rfq.commit_end || now >= rfq.reveal_end {
            return Err(Error::WindowClosed);
        }
        if receive_amount <= 0 {
            return Err(Error::InvalidState);
        }
        let key = DataKey::Bid(rfq_id, maker.clone());
        let mut bid: Bid = env.storage().persistent().get(&key).ok_or(Error::NotFound)?;
        if bid.revealed || bid.invalid {
            return Err(Error::DuplicateCommit);
        }
        let computed = commitment_hash(
            &env,
            rfq.network_id_field,
            rfq.contract_id_field,
            rfq.rfq_id_field,
            bid.maker_field.clone(),
            rfq.sell_asset_field,
            rfq.buy_asset_field,
            rfq.sell_amount,
            receive_amount,
            salt,
        )?;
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

    /// Finalize after the reveal window: deterministic winner selection
    /// (receive_amount desc, commit sequence asc, maker_field asc),
    /// non-reveal/invalid-reveal penalties, and non-winner collateral release.
    pub fn finalize(env: Env, rfq_id: u64) -> Result<Option<Address>, Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Open || now < rfq.reveal_end || now >= rfq.grace_end {
            return Err(Error::InvalidState);
        }

        let makers = get_makers(&env, rfq_id);
        let mut best_maker: Option<Address> = None;
        let mut best_receive: i128 = 0;
        let mut best_seq: u32 = u32::MAX;
        let mut best_maker_field: Option<U256> = None;

        // Pass 1: find deterministic winner among revealed valid bids >= min_receive.
        for maker in makers.iter() {
            let key = DataKey::Bid(rfq_id, maker.clone());
            if let Some(bid) = env.storage().persistent().get::<DataKey, Bid>(&key) {
                if bid.revealed && !bid.invalid && bid.receive_amount >= rfq.min_receive {
                    let is_better = match &best_maker_field {
                        None => true,
                        Some(bf) => {
                            if bid.receive_amount != best_receive {
                                bid.receive_amount > best_receive
                            } else if bid.sequence != best_seq {
                                bid.sequence < best_seq
                            } else {
                                bid.maker_field < *bf
                            }
                        }
                    };
                    if is_better {
                        best_maker = Some(maker.clone());
                        best_receive = bid.receive_amount;
                        best_seq = bid.sequence;
                        best_maker_field = Some(bid.maker_field);
                    }
                }
            }
        }

        // Pass 2: slash unrevealed/invalid makers and return honest non-winner collateral.
        let penalty = checked_bps(rfq.maker_collateral, rfq.non_reveal_bps)?;
        let refund_after_penalty = rfq
            .maker_collateral
            .checked_sub(penalty)
            .ok_or(Error::Overflow)?;

        for maker in makers.iter() {
            let key = DataKey::Bid(rfq_id, maker.clone());
            if let Some(mut bid) = env.storage().persistent().get::<DataKey, Bid>(&key) {
                if !bid.collateral_locked {
                    continue;
                }
                let is_winner = best_maker.as_ref() == Some(&maker);
                if is_winner {
                    // Winner's collateral remains locked until settle or expire_default.
                    continue;
                }
                if !bid.revealed || bid.invalid {
                    token_transfer_out(&env, &rfq.collateral_token, &rfq.taker, penalty);
                    token_transfer_out(&env, &rfq.collateral_token, &maker, refund_after_penalty);
                } else {
                    token_transfer_out(&env, &rfq.collateral_token, &maker, rfq.maker_collateral);
                }
                bid.collateral_locked = false;
                env.storage().persistent().set(&key, &bid);
                env.storage()
                    .persistent()
                    .remove(&DataKey::Escrow(rfq_id, maker));
            }
        }

        if let Some(winner) = best_maker.clone() {
            rfq.winner = Some(winner);
            rfq.winner_receive = best_receive;
            rfq.status = Status::Finalized;
        } else {
            rfq.status = Status::Expired;
        }
        put_rfq(&env, rfq_id, &rfq);
        Ok(best_maker)
    }

    /// Settle both legs atomically inside the grace window after oracle guard passes.
    pub fn settle(
        env: Env,
        rfq_id: u64,
        reference_price: i128,
        observed_at: u64,
    ) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Finalized || now >= rfq.grace_end {
            return Err(Error::InvalidState);
        }
        if reference_price <= 0 {
            return Err(Error::OracleStale);
        }
        if observed_at > now || now - observed_at > rfq.oracle_max_age {
            return Err(Error::OracleStale);
        }
        let winner = rfq.winner.clone().ok_or(Error::InvalidState)?;
        winner.require_auth();

        let receive = rfq.winner_receive;
        let fee = checked_bps(receive, rfq.fee_bps)?;
        let net = receive.checked_sub(fee).ok_or(Error::Overflow)?;
        let reference_receive = checked_mul_div(rfq.sell_amount, reference_price, 10_000_000)?;
        if reference_receive > 0 {
            let diff = if net >= reference_receive {
                net - reference_receive
            } else {
                reference_receive - net
            };
            let dev_bps = checked_mul_div(diff, 10_000, reference_receive)?;
            if dev_bps > rfq.oracle_max_dev_bps as i128 {
                return Err(Error::OracleDeviation);
            }
        }

        // Winner funds buy leg into contract.
        token_transfer_in(&env, &rfq.buy_token, &winner, receive);
        // Pay taker net and fee_recipient fee (exact conservation).
        token_transfer_out(&env, &rfq.buy_token, &rfq.taker, net);
        if fee > 0 {
            token_transfer_out(&env, &rfq.buy_token, &rfq.fee_recipient, fee);
        }
        // Release taker sell escrow to winner.
        let escrow = rfq.taker_escrow;
        token_transfer_out(&env, &rfq.sell_token, &winner, escrow);
        // Return winner collateral.
        token_transfer_out(&env, &rfq.collateral_token, &winner, rfq.maker_collateral);

        let key = DataKey::Bid(rfq_id, winner.clone());
        if let Some(mut bid) = env.storage().persistent().get::<DataKey, Bid>(&key) {
            bid.collateral_locked = false;
            env.storage().persistent().set(&key, &bid);
        }
        env.storage()
            .persistent()
            .remove(&DataKey::Escrow(rfq_id, rfq.taker.clone()));
        env.storage()
            .persistent()
            .remove(&DataKey::Escrow(rfq_id, winner));

        rfq.taker_escrow = 0;
        rfq.status = Status::Settled;
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Expire an unfinalized open RFQ once the grace window has elapsed, applying
    /// non-reveal penalties and returning honest makers' collateral.
    pub fn expire(env: Env, rfq_id: u64) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Open || now < rfq.grace_end {
            return Err(Error::InvalidState);
        }
        let penalty = checked_bps(rfq.maker_collateral, rfq.non_reveal_bps)?;
        let refund_after_penalty = rfq
            .maker_collateral
            .checked_sub(penalty)
            .ok_or(Error::Overflow)?;

        let makers = get_makers(&env, rfq_id);
        for maker in makers.iter() {
            let key = DataKey::Bid(rfq_id, maker.clone());
            if let Some(mut bid) = env.storage().persistent().get::<DataKey, Bid>(&key) {
                if !bid.collateral_locked {
                    continue;
                }
                if !bid.revealed || bid.invalid {
                    token_transfer_out(&env, &rfq.collateral_token, &rfq.taker, penalty);
                    token_transfer_out(&env, &rfq.collateral_token, &maker, refund_after_penalty);
                } else {
                    token_transfer_out(&env, &rfq.collateral_token, &maker, rfq.maker_collateral);
                }
                bid.collateral_locked = false;
                env.storage().persistent().set(&key, &bid);
                env.storage()
                    .persistent()
                    .remove(&DataKey::Escrow(rfq_id, maker));
            }
        }
        rfq.status = Status::Expired;
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Slash the defaulting winner after the grace window. Taker escrow is released via `refund`.
    pub fn expire_default(env: Env, rfq_id: u64) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Finalized || now < rfq.grace_end {
            return Err(Error::InvalidState);
        }
        let winner = rfq.winner.clone().ok_or(Error::InvalidState)?;
        let penalty = checked_bps(rfq.maker_collateral, rfq.default_bps)?;
        let refund = rfq
            .maker_collateral
            .checked_sub(penalty)
            .ok_or(Error::Overflow)?;

        let key = DataKey::Bid(rfq_id, winner.clone());
        if let Some(mut bid) = env.storage().persistent().get::<DataKey, Bid>(&key) {
            if bid.collateral_locked {
                token_transfer_out(&env, &rfq.collateral_token, &rfq.taker, penalty);
                token_transfer_out(&env, &rfq.collateral_token, &winner, refund);
                bid.collateral_locked = false;
                env.storage().persistent().set(&key, &bid);
            }
        }
        env.storage()
            .persistent()
            .remove(&DataKey::Escrow(rfq_id, winner));

        rfq.status = Status::Defaulted;
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Refund taker sell escrow and close an Expired or Defaulted RFQ.
    pub fn refund(env: Env, rfq_id: u64) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        if rfq.status != Status::Expired && rfq.status != Status::Defaulted {
            return Err(Error::InvalidState);
        }
        if rfq.taker_escrow > 0 {
            let amount = rfq.taker_escrow;
            rfq.taker_escrow = 0;
            token_transfer_out(&env, &rfq.sell_token, &rfq.taker, amount);
            env.storage()
                .persistent()
                .remove(&DataKey::Escrow(rfq_id, rfq.taker.clone()));
        }
        rfq.status = Status::Closed;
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

    pub fn get_bid_view(env: Env, rfq_id: u64, maker: Address) -> Result<Bid, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Bid(rfq_id, maker))
            .ok_or(Error::NotFound)
    }

    pub fn get_makers_view(env: Env, rfq_id: u64) -> Vec<Address> {
        get_makers(&env, rfq_id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, Ledger},
        token::{StellarAssetClient, TokenClient},
        Env,
    };

    fn u256_from_hex(env: &Env, hex: [u8; 32]) -> U256 {
        let b: Bytes = soroban_sdk::BytesN::from_array(env, &hex).into();
        U256::from_be_bytes(env, &b)
    }

    struct Fixture<'a> {
        env: Env,
        client: SealQuoteClient<'a>,
        taker: Address,
        treasury: Address,
        maker1: Address,
        maker2: Address,
        maker3: Address,
        sell_token: Address,
        buy_token: Address,
        col_token: Address,
        net_f: U256,
        ctr_f: U256,
        rfq_f: U256,
        sell_f: U256,
        buy_f: U256,
        m1_f: U256,
        m2_f: U256,
        m3_f: U256,
    }

    fn setup() -> Fixture<'static> {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().with_mut(|l| l.timestamp = 1_000);

        let contract_id = env.register(SealQuote, ());
        let client: SealQuoteClient<'static> =
            unsafe { core::mem::transmute(SealQuoteClient::new(&env, &contract_id)) };

        let admin = Address::generate(&env);
        let taker = Address::generate(&env);
        let treasury = Address::generate(&env);
        let maker1 = Address::generate(&env);
        let maker2 = Address::generate(&env);
        let maker3 = Address::generate(&env);

        let sell_sac = env.register_stellar_asset_contract_v2(admin.clone());
        let buy_sac = env.register_stellar_asset_contract_v2(admin.clone());
        let col_sac = env.register_stellar_asset_contract_v2(admin);

        let sell_token = sell_sac.address();
        let buy_token = buy_sac.address();
        let col_token = col_sac.address();

        StellarAssetClient::new(&env, &sell_token).mint(&taker, &10_000_000_000);
        for m in [&maker1, &maker2, &maker3] {
            StellarAssetClient::new(&env, &buy_token).mint(m, &10_000_000_000);
            StellarAssetClient::new(&env, &col_token).mint(m, &10_000_000_000);
        }

        let net_f = U256::from_u32(&env, 101);
        let ctr_f = U256::from_u32(&env, 202);
        let rfq_f = U256::from_u32(&env, 1);
        let sell_f = U256::from_u32(&env, 303);
        let buy_f = U256::from_u32(&env, 404);
        let m1_f = U256::from_u32(&env, 11);
        let m2_f = U256::from_u32(&env, 22);
        let m3_f = U256::from_u32(&env, 33);

        Fixture {
            env,
            client,
            taker,
            treasury,
            maker1,
            maker2,
            maker3,
            sell_token,
            buy_token,
            col_token,
            net_f,
            ctr_f,
            rfq_f,
            sell_f,
            buy_f,
            m1_f,
            m2_f,
            m3_f,
        }
    }

    fn open_standard(f: &Fixture, rfq_id: u64) {
        f.client.open_rfq(
            &rfq_id,
            &f.taker,
            &f.treasury,
            &f.sell_token,
            &f.buy_token,
            &1_000_000_000, // 100.0000000
            &950_000_000,   // min_receive 95.0
            &50_000_000,    // collateral 5.0
            &f.col_token,
            &60,            // commit_seconds (1000..1060)
            &60,            // reveal_seconds (1060..1120)
            &120,           // grace_seconds  (1120..1240)
            &10,            // fee_bps = 0.10%
            &2000,          // non_reveal_bps = 20%
            &3000,          // default_bps = 30%
            &10_000_000,    // oracle_price = 1.0000000
            &60,            // oracle_max_age = 60s
            &500,           // oracle_max_dev_bps = 5%
            &f.net_f,
            &f.ctr_f,
            &f.rfq_f,
            &f.sell_f,
            &f.buy_f,
        );
    }

    #[test]
    fn cross_language_poseidon_vector_matches_typescript() {
        let env = Env::default();
        let contract_id = env.register(SealQuote, ());
        let client = SealQuoteClient::new(&env, &contract_id);

        // Exact vector generated by packages/domain/src/commitment.ts
        let network_id = u256_from_hex(&env, [
            0x09, 0xce, 0xe3, 0x46, 0x80, 0x81, 0x71, 0x8a, 0x0a, 0xc9, 0xfa, 0x13, 0x7e, 0x91, 0xca, 0x13,
            0xf2, 0x90, 0x8a, 0xfc, 0x9c, 0x49, 0x25, 0x2b, 0x50, 0x6c, 0x41, 0xc9, 0xcd, 0x91, 0xee, 0xc9,
        ]);
        let contract_f = u256_from_hex(&env, [
            0x14, 0x05, 0x70, 0xf2, 0x3f, 0x62, 0xb0, 0xb9, 0xf6, 0x8e, 0x59, 0x7b, 0x1f, 0x18, 0x23, 0xc9,
            0x24, 0xfe, 0x1b, 0x31, 0x46, 0xc8, 0x8b, 0xf6, 0x85, 0xca, 0xad, 0x89, 0x9c, 0x69, 0xe4, 0x0f,
        ]);
        let rfq_id_f = u256_from_hex(&env, [
            0x0a, 0xbe, 0x15, 0x8e, 0x3c, 0xd1, 0xbc, 0x8e, 0x2c, 0xca, 0xf4, 0xe1, 0xfc, 0x57, 0x8e, 0x9c,
            0xf7, 0x45, 0xd4, 0x59, 0xae, 0xbc, 0x3c, 0x27, 0x38, 0x5a, 0x67, 0xb5, 0xd7, 0x87, 0x5b, 0x49,
        ]);
        let maker_f = u256_from_hex(&env, [
            0x21, 0xf2, 0x6e, 0xfd, 0xaf, 0xfc, 0x6d, 0x05, 0xbb, 0x22, 0x41, 0xfd, 0x3e, 0x21, 0x1f, 0x42,
            0xf4, 0xc1, 0xb7, 0x54, 0xa6, 0x1f, 0x99, 0xc3, 0x72, 0x66, 0x03, 0xfa, 0x49, 0x84, 0xbc, 0xaa,
        ]);
        let sell_asset_f = u256_from_hex(&env, [
            0x24, 0xc9, 0x51, 0xaa, 0xce, 0x5d, 0x7f, 0xd9, 0x31, 0x50, 0x78, 0x5e, 0x60, 0x6e, 0x81, 0x1e,
            0xa2, 0xf0, 0xb6, 0x79, 0xc6, 0xa1, 0x71, 0x23, 0x77, 0x44, 0x52, 0xeb, 0xaf, 0xdd, 0x70, 0x59,
        ]);
        let buy_asset_f = u256_from_hex(&env, [
            0x1e, 0x66, 0x14, 0xe4, 0x07, 0x02, 0xe7, 0xf5, 0xd0, 0x0b, 0xad, 0xde, 0x26, 0xf6, 0x5b, 0x17,
            0x33, 0xb2, 0x5c, 0xff, 0x94, 0xd8, 0x63, 0x22, 0xf7, 0x90, 0x7d, 0x60, 0xff, 0xf5, 0x02, 0x73,
        ]);
        let salt = U256::from_u128(&env, 12345678901234567890u128);
        let expected = u256_from_hex(&env, [
            0x12, 0x36, 0xeb, 0x54, 0xcb, 0xc2, 0x6b, 0xeb, 0xc0, 0xbd, 0x93, 0x83, 0xeb, 0x6a, 0xb9, 0x51,
            0xd9, 0x81, 0x21, 0xf2, 0xe8, 0x54, 0xe5, 0x25, 0xa8, 0xc9, 0x3c, 0xc1, 0xb5, 0xec, 0x59, 0x0e,
        ]);

        let actual = client.compute_commitment(
            &network_id,
            &contract_f,
            &rfq_id_f,
            &maker_f,
            &sell_asset_f,
            &buy_asset_f,
            &1_000_000_000,
            &995_000_000,
            &salt,
        );
        assert_eq!(actual, expected);
    }

    #[test]
    fn three_bids_winner_selection_and_atomic_settlement() {
        let f = setup();
        open_standard(&f, 1);

        let s1 = U256::from_u32(&f.env, 7771);
        let s2 = U256::from_u32(&f.env, 7772);
        let s3 = U256::from_u32(&f.env, 7773);

        let c1 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m1_f, &f.sell_f, &f.buy_f, &1_000_000_000, &990_000_000, &s1);
        let c2 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m2_f, &f.sell_f, &f.buy_f, &1_000_000_000, &1_010_000_000, &s2);
        let c3 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m3_f, &f.sell_f, &f.buy_f, &1_000_000_000, &995_000_000, &s3);

        assert_eq!(f.client.commit(&1, &f.maker1, &c1, &f.m1_f), 1);
        assert_eq!(f.client.commit(&1, &f.maker2, &c2, &f.m2_f), 2);
        assert_eq!(f.client.commit(&1, &f.maker3, &c3, &f.m3_f), 3);

        // Reveal window [1060, 1120)
        f.env.ledger().with_mut(|l| l.timestamp = 1_070);
        assert!(f.client.reveal(&1, &f.maker1, &990_000_000, &s1));
        assert!(f.client.reveal(&1, &f.maker2, &1_010_000_000, &s2));
        // maker3 does NOT reveal -> should be slashed 20% of 50_000_000 = 10_000_000

        // Grace window [1120, 1240)
        f.env.ledger().with_mut(|l| l.timestamp = 1_130);
        let winner = f.client.finalize(&1);
        assert_eq!(winner, Some(f.maker2.clone()));

        let col = TokenClient::new(&f.env, &f.col_token);
        let sell = TokenClient::new(&f.env, &f.sell_token);
        let buy = TokenClient::new(&f.env, &f.buy_token);

        // maker1 got full collateral back; maker3 slashed 10M to taker; maker2 still locked
        assert_eq!(col.balance(&f.maker1), 10_000_000_000);
        assert_eq!(col.balance(&f.maker3), 9_990_000_000);
        assert_eq!(col.balance(&f.taker), 10_000_000);
        assert_eq!(col.balance(&f.maker2), 9_950_000_000);

        // Settle
        f.client.settle(&1, &10_000_000, &1_125);
        assert_eq!(f.client.get_phase(&1), Status::Settled);

        // Conservation check: fee = 0.10% of 1_010_000_000 = 1_010_000; net = 1_008_990_000
        assert_eq!(buy.balance(&f.taker), 1_008_990_000);
        assert_eq!(buy.balance(&f.treasury), 1_010_000);
        assert_eq!(sell.balance(&f.maker2), 1_000_000_000);
        assert_eq!(col.balance(&f.maker2), 10_000_000_000);

        // Repeat settle rejected
        assert!(f.client.try_settle(&1, &10_000_000, &1_125).is_err());
    }

    #[test]
    fn altered_reveal_is_rejected_and_slashed_on_finalize() {
        let f = setup();
        open_standard(&f, 2);

        let s1 = U256::from_u32(&f.env, 9001);
        let c1 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m1_f, &f.sell_f, &f.buy_f, &1_000_000_000, &990_000_000, &s1);
        f.client.commit(&2, &f.maker1, &c1, &f.m1_f);

        f.env.ledger().with_mut(|l| l.timestamp = 1_070);
        // Altered amount -> returns false, marks invalid
        assert!(!f.client.reveal(&2, &f.maker1, &991_000_000, &s1));
        let bid = f.client.get_bid_view(&2, &f.maker1);
        assert!(bid.invalid);
        assert!(!bid.revealed);

        f.env.ledger().with_mut(|l| l.timestamp = 1_130);
        // No valid winner -> RFQ expires and maker1 is slashed
        let winner = f.client.finalize(&2);
        assert_eq!(winner, None);
        assert_eq!(f.client.get_phase(&2), Status::Expired);

        let col = TokenClient::new(&f.env, &f.col_token);
        assert_eq!(col.balance(&f.taker), 10_000_000);
        assert_eq!(col.balance(&f.maker1), 9_990_000_000);

        // Refund returns taker sell escrow and closes RFQ
        f.client.refund(&2);
        assert_eq!(f.client.get_phase(&2), Status::Closed);
        let sell = TokenClient::new(&f.env, &f.sell_token);
        assert_eq!(sell.balance(&f.taker), 10_000_000_000);
    }

    #[test]
    fn tie_break_prefers_lowest_commit_sequence() {
        let f = setup();
        open_standard(&f, 3);

        let s1 = U256::from_u32(&f.env, 111);
        let s2 = U256::from_u32(&f.env, 222);
        let c1 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m1_f, &f.sell_f, &f.buy_f, &1_000_000_000, &1_000_000_000, &s1);
        let c2 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m2_f, &f.sell_f, &f.buy_f, &1_000_000_000, &1_000_000_000, &s2);

        f.client.commit(&3, &f.maker1, &c1, &f.m1_f); // seq 1
        f.client.commit(&3, &f.maker2, &c2, &f.m2_f); // seq 2

        f.env.ledger().with_mut(|l| l.timestamp = 1_070);
        // maker2 reveals FIRST, maker1 reveals SECOND — reveal order must NOT matter
        assert!(f.client.reveal(&3, &f.maker2, &1_000_000_000, &s2));
        assert!(f.client.reveal(&3, &f.maker1, &1_000_000_000, &s1));

        f.env.ledger().with_mut(|l| l.timestamp = 1_130);
        let winner = f.client.finalize(&3);
        assert_eq!(winner, Some(f.maker1));
    }

    #[test]
    fn deadline_boundaries_and_oracle_guards_are_enforced() {
        let f = setup();
        open_standard(&f, 4);

        let s1 = U256::from_u32(&f.env, 4001);
        let c1 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m1_f, &f.sell_f, &f.buy_f, &1_000_000_000, &1_000_000_000, &s1);

        // Reveal before commit_end fails
        f.client.commit(&4, &f.maker1, &c1, &f.m1_f);
        assert!(f.client.try_reveal(&4, &f.maker1, &1_000_000_000, &s1).is_err());

        // Commit at exact commit_end (1060) fails
        f.env.ledger().with_mut(|l| l.timestamp = 1_060);
        assert!(f.client.try_commit(&4, &f.maker2, &c1, &f.m2_f).is_err());

        // Reveal at 1060 succeeds; finalize before 1120 fails
        assert!(f.client.reveal(&4, &f.maker1, &1_000_000_000, &s1));
        assert!(f.client.try_finalize(&4).is_err());

        // Finalize at 1120 succeeds
        f.env.ledger().with_mut(|l| l.timestamp = 1_120);
        assert_eq!(f.client.finalize(&4), Some(f.maker1.clone()));

        // Stale oracle (1120 - 1000 = 120 > max_age 60) rejected
        assert!(f.client.try_settle(&4, &10_000_000, &1_000).is_err());
        // Oracle deviation > 5% (reference price 1.50 => ref_receive 1.5B vs net ~1.0B) rejected
        assert!(f.client.try_settle(&4, &15_000_000, &1_115).is_err());
        // Valid oracle succeeds
        f.client.settle(&4, &10_000_000, &1_115);
        assert_eq!(f.client.get_phase(&4), Status::Settled);
    }

    #[test]
    fn winner_default_and_refund_conserve_funds() {
        let f = setup();
        open_standard(&f, 5);

        let s1 = U256::from_u32(&f.env, 5001);
        let c1 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m1_f, &f.sell_f, &f.buy_f, &1_000_000_000, &1_000_000_000, &s1);
        f.client.commit(&5, &f.maker1, &c1, &f.m1_f);

        f.env.ledger().with_mut(|l| l.timestamp = 1_070);
        assert!(f.client.reveal(&5, &f.maker1, &1_000_000_000, &s1));

        f.env.ledger().with_mut(|l| l.timestamp = 1_130);
        assert_eq!(f.client.finalize(&5), Some(f.maker1.clone()));

        // Past grace_end (1240): settle fails, expire_default succeeds
        f.env.ledger().with_mut(|l| l.timestamp = 1_240);
        assert!(f.client.try_settle(&5, &10_000_000, &1_235).is_err());
        f.client.expire_default(&5);
        assert_eq!(f.client.get_phase(&5), Status::Defaulted);

        // 30% of 50M = 15M to taker, 35M back to maker1
        let col = TokenClient::new(&f.env, &f.col_token);
        assert_eq!(col.balance(&f.taker), 15_000_000);
        assert_eq!(col.balance(&f.maker1), 9_985_000_000);

        // Refund returns taker sell escrow
        f.client.refund(&5);
        assert_eq!(f.client.get_phase(&5), Status::Closed);
        let sell = TokenClient::new(&f.env, &f.sell_token);
        assert_eq!(sell.balance(&f.taker), 10_000_000_000);
    }

    #[test]
    fn expire_unfinalized_and_refund_conserve_funds() {
        let f = setup();
        open_standard(&f, 6);

        let s1 = U256::from_u32(&f.env, 6001);
        let c1 = f.client.compute_commitment(&f.net_f, &f.ctr_f, &f.rfq_f, &f.m1_f, &f.sell_f, &f.buy_f, &1_000_000_000, &1_000_000_000, &s1);
        f.client.commit(&6, &f.maker1, &c1, &f.m1_f);

        // Jump past grace_end without reveal or finalize
        f.env.ledger().with_mut(|l| l.timestamp = 1_300);
        f.client.expire(&6);
        assert_eq!(f.client.get_phase(&6), Status::Expired);
        f.client.refund(&6);
        assert_eq!(f.client.get_phase(&6), Status::Closed);

        let col = TokenClient::new(&f.env, &f.col_token);
        let sell = TokenClient::new(&f.env, &f.sell_token);
        assert_eq!(col.balance(&f.taker), 10_000_000);
        assert_eq!(col.balance(&f.maker1), 9_990_000_000);
        assert_eq!(sell.balance(&f.taker), 10_000_000_000);
    }
}
