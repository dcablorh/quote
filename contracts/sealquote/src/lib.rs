//! SealQuote core RFQ contract (Soroban, Protocol 30 baseline).
//!
//! Development contract. See docs/BUILD_STATUS.md and docs/COMPATIBILITY.md
//! for verification evidence and deployment blockers.
//!
//! Commitment encoding on-chain uses Poseidon2 over the BN254 scalar field
//! (`soroban-poseidon` v30) with ten field elements:
//!   [DOMAIN, network_id, contract_id, rfq_id, maker, sell_asset, buy_asset,
//!    sell_amount, receive_amount, salt]
//! The ledger network ID and SHA-256 digests of address ScVal XDR are reduced
//! into the scalar field on-chain. Amounts use integer base units.
//!
//! Rounding policy: all fee and penalty math uses integer floor division.
//! Deadlines use ledger close time in seconds (CAP-88 millisecond timestamps
//! are not exposed here; see docs/STELLAR_2026.md).

#![no_std]

use soroban_poseidon::poseidon2_hash;
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, crypto::bn254::Bn254Fr,
    token::TokenClient, vec, xdr::ToXdr, Address, Env, Vec, U256,
};

const MAX_MAKERS: u32 = 10;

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
    MakerLimit = 15,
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
    pub eligible_makers: Vec<Address>,
    pub oracle: Address,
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
    Makers(u64),
}

#[contract]
pub struct SealQuote;

fn checked_bps(amount: i128, bps: u32) -> Result<i128, Error> {
    let bps = i128::from(bps);
    let whole = (amount / 10_000).checked_mul(bps).ok_or(Error::Overflow)?;
    whole
        .checked_add((amount % 10_000) * bps / 10_000)
        .ok_or(Error::Overflow)
}

fn token_transfer_in(env: &Env, token: &Address, from: &Address, amount: i128) {
    TokenClient::new(env, token).transfer(from, &env.current_contract_address(), &amount);
}

fn token_transfer_out(env: &Env, token: &Address, to: &Address, amount: i128) {
    if amount > 0 {
        TokenClient::new(env, token).transfer(&env.current_contract_address(), to, &amount);
    }
}

fn address_field(env: &Env, address: &Address) -> U256 {
    let hash = env.crypto().sha256(&address.clone().to_xdr(env));
    let value = U256::from_be_bytes(env, &hash.to_bytes().into());
    Bn254Fr::from(value).as_u256().clone()
}

fn commitment_hash(
    env: &Env,
    rfq_id: u64,
    rfq: &Rfq,
    maker: &Address,
    receive_amount: i128,
    salt: U256,
) -> U256 {
    let network_id = U256::from_be_bytes(env, &env.ledger().network_id().into());
    let network = Bn254Fr::from(network_id);
    let domain = U256::from_be_bytes(
        env,
        &soroban_sdk::Bytes::from_array(
            env,
            &[
                0x53, 0x51, 0x2d, 0x63, 0x6f, 0x6d, 0x6d, 0x69, 0x74, 0x2d, 0x76, 0x31, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
            ],
        ),
    );
    let inputs = vec![
        env,
        Bn254Fr::from(domain).as_u256().clone(),
        network.as_u256().clone(),
        address_field(env, &env.current_contract_address()),
        U256::from_u128(env, rfq_id as u128),
        address_field(env, maker),
        address_field(env, &rfq.sell_token),
        address_field(env, &rfq.buy_token),
        U256::from_u128(env, rfq.sell_amount as u128),
        U256::from_u128(env, receive_amount as u128),
        salt,
    ];
    poseidon2_hash::<4, Bn254Fr>(env, &inputs)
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

fn committed_makers(env: &Env, rfq_id: u64) -> Vec<Address> {
    env.storage()
        .persistent()
        .get(&DataKey::Makers(rfq_id))
        .unwrap_or_else(|| Vec::new(env))
}

fn release_bid_collateral(
    env: &Env,
    rfq: &Rfq,
    maker: &Address,
    bid: &mut Bid,
    key: &DataKey,
) -> Result<(), Error> {
    let penalty = if bid.revealed && !bid.invalid {
        0
    } else {
        checked_bps(rfq.maker_collateral, rfq.non_reveal_bps)?
    };
    bid.collateral_locked = false;
    env.storage().persistent().set(key, bid);
    token_transfer_out(env, &rfq.collateral_token, &rfq.taker, penalty);
    token_transfer_out(
        env,
        &rfq.collateral_token,
        maker,
        rfq.maker_collateral - penalty,
    );
    Ok(())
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
        eligible_makers: Vec<Address>,
        oracle: Address,
        oracle_max_age: u64,
        oracle_max_dev_bps: u32,
    ) -> Result<(), Error> {
        taker.require_auth();
        if env.storage().persistent().has(&DataKey::Rfq(rfq_id)) {
            return Err(Error::AlreadyExists);
        }
        if sell_amount <= 0 || min_receive <= 0 || maker_collateral <= 0 {
            return Err(Error::InvalidState);
        }
        if sell_token == buy_token || fee_bps > 500 || non_reveal_bps > 5000 || default_bps > 5000 {
            return Err(Error::InvalidState);
        }
        if commit_seconds == 0 || reveal_seconds == 0 || grace_seconds == 0 {
            return Err(Error::InvalidState);
        }
        if eligible_makers.is_empty()
            || eligible_makers.len() > MAX_MAKERS
            || oracle == taker
            || oracle_max_age == 0
            || oracle_max_dev_bps > 10_000
        {
            return Err(Error::InvalidState);
        }
        let mut seen = Vec::new(&env);
        for maker in eligible_makers.iter() {
            if maker == taker || maker == oracle || seen.contains(&maker) {
                return Err(Error::MakerNotEligible);
            }
            seen.push_back(maker);
        }
        let now = env.ledger().timestamp();
        let commit_end = now.checked_add(commit_seconds).ok_or(Error::Overflow)?;
        let reveal_end = commit_end
            .checked_add(reveal_seconds)
            .ok_or(Error::Overflow)?;
        let grace_end = reveal_end
            .checked_add(grace_seconds)
            .ok_or(Error::Overflow)?;
        token_transfer_in(&env, &sell_token, &taker, sell_amount);
        let rfq = Rfq {
            taker: taker.clone(),
            sell_token,
            buy_token,
            sell_amount,
            min_receive,
            maker_collateral,
            collateral_token: collateral_token.clone(),
            commit_end,
            reveal_end,
            grace_end,
            fee_bps,
            non_reveal_bps,
            default_bps,
            eligible_makers,
            oracle,
            oracle_price: 0,
            oracle_obs_at: 0,
            oracle_max_age,
            oracle_max_dev_bps,
            status: Status::Open,
            commit_count: 0,
            winner: None,
            winner_receive: 0,
            taker_escrow: sell_amount,
        };
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Maker locks collateral and submits one commitment inside the commit window.
    #[allow(clippy::too_many_arguments)]
    pub fn commit(env: Env, rfq_id: u64, maker: Address, commitment: U256) -> Result<(), Error> {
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
        if !rfq.eligible_makers.contains(&maker) {
            return Err(Error::MakerNotEligible);
        }
        let mut makers = committed_makers(&env, rfq_id);
        if makers.len() >= MAX_MAKERS {
            return Err(Error::MakerLimit);
        }
        rfq.commit_count += 1;
        token_transfer_in(&env, &rfq.collateral_token, &maker, rfq.maker_collateral);
        let bid = Bid {
            commitment,
            sequence: rfq.commit_count,
            receive_amount: 0,
            revealed: false,
            invalid: false,
            collateral_locked: true,
        };
        env.storage().persistent().set(&key, &bid);
        makers.push_back(maker);
        env.storage()
            .persistent()
            .set(&DataKey::Makers(rfq_id), &makers);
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
        let mut bid: Bid = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::NotFound)?;
        if bid.revealed || bid.invalid {
            return Err(Error::DuplicateCommit);
        }
        if receive_amount <= 0
            || Bn254Fr::from(salt.clone()).as_u256() != &salt
            || commitment_hash(&env, rfq_id, &rfq, &maker, receive_amount, salt) != bid.commitment
        {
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
        let makers = committed_makers(&env, rfq_id);
        let mut best_net = 0;
        // Makers are stored in commit order. Keep the earlier bid on a tie.
        for maker in makers.iter() {
            let key = DataKey::Bid(rfq_id, maker.clone());
            let bid: Bid = env
                .storage()
                .persistent()
                .get(&key)
                .ok_or(Error::NotFound)?;
            if bid.revealed && !bid.invalid {
                let net = bid.receive_amount - checked_bps(bid.receive_amount, rfq.fee_bps)?;
                if net >= rfq.min_receive && net > best_net {
                    best_net = net;
                    rfq.winner_receive = bid.receive_amount;
                    rfq.winner = Some(maker);
                }
            }
        }
        rfq.status = if rfq.winner.is_some() {
            Status::Finalized
        } else {
            Status::Expired
        };
        put_rfq(&env, rfq_id, &rfq);
        Ok(rfq.winner)
    }

    /// Recover an auction that was never finalized before grace ended.
    pub fn expire(env: Env, rfq_id: u64) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        if rfq.status != Status::Open || env.ledger().timestamp() < rfq.grace_end {
            return Err(Error::InvalidState);
        }
        rfq.status = Status::Expired;
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Release an eligible participant's escrow to its recorded owner.
    pub fn withdraw_refund(env: Env, rfq_id: u64, participant: Address) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        if rfq.status == Status::Open {
            return Err(Error::InvalidState);
        }
        if participant == rfq.taker {
            if rfq.status != Status::Expired || rfq.taker_escrow == 0 {
                return Err(Error::InvalidState);
            }
            let amount = rfq.taker_escrow;
            rfq.taker_escrow = 0;
            put_rfq(&env, rfq_id, &rfq);
            token_transfer_out(&env, &rfq.sell_token, &participant, amount);
            return Ok(());
        }
        if rfq.winner.as_ref() == Some(&participant) {
            return Err(Error::InvalidState);
        }
        let key = DataKey::Bid(rfq_id, participant.clone());
        let mut bid: Bid = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::NotFound)?;
        if !bid.collateral_locked {
            return Err(Error::InvalidState);
        }
        release_bid_collateral(&env, &rfq, &participant, &mut bid, &key)
    }

    /// Publish a price in buy base units per 10^7 sell base units.
    pub fn publish_price(
        env: Env,
        rfq_id: u64,
        price: i128,
        observed_at: u64,
    ) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        rfq.oracle.require_auth();
        let now = env.ledger().timestamp();
        if !matches!(rfq.status, Status::Open | Status::Finalized) || now >= rfq.grace_end {
            return Err(Error::InvalidState);
        }
        if price <= 0
            || observed_at > now
            || now - observed_at > rfq.oracle_max_age
            || (rfq.oracle_price > 0 && observed_at <= rfq.oracle_obs_at)
        {
            return Err(Error::OracleStale);
        }
        rfq.oracle_price = price;
        rfq.oracle_obs_at = observed_at;
        put_rfq(&env, rfq_id, &rfq);
        Ok(())
    }

    /// Settle both legs against the authenticated, fresh reference price.
    pub fn settle(env: Env, rfq_id: u64) -> Result<(), Error> {
        let mut rfq = get_rfq(&env, rfq_id)?;
        let now = env.ledger().timestamp();
        if rfq.status != Status::Finalized || now >= rfq.grace_end {
            return Err(Error::InvalidState);
        }
        if rfq.oracle_price == 0
            || rfq.oracle_obs_at > now
            || now - rfq.oracle_obs_at > rfq.oracle_max_age
        {
            return Err(Error::OracleStale);
        }
        let winner = rfq.winner.clone().ok_or(Error::InvalidState)?;
        winner.require_auth();
        let receive = rfq.winner_receive;
        let fee = checked_bps(receive, rfq.fee_bps)?;
        let net = receive.checked_sub(fee).ok_or(Error::Overflow)?;
        let sell = U256::from_u128(&env, rfq.sell_amount as u128);
        let price = U256::from_u128(&env, rfq.oracle_price as u128);
        let reference = sell
            .checked_mul(&price)
            .ok_or(Error::Overflow)?
            .checked_div(&U256::from_u32(&env, 10_000_000))
            .ok_or(Error::Overflow)?;
        if reference == U256::from_u32(&env, 0) {
            return Err(Error::OracleDeviation);
        }
        let net_units = U256::from_u128(&env, net as u128);
        let diff = if net_units >= reference {
            net_units.sub(&reference)
        } else {
            reference.sub(&net_units)
        };
        let deviation = diff
            .checked_mul(&U256::from_u32(&env, 10_000))
            .ok_or(Error::Overflow)?;
        let limit = reference
            .checked_mul(&U256::from_u32(&env, rfq.oracle_max_dev_bps))
            .ok_or(Error::Overflow)?;
        if deviation > limit {
            return Err(Error::OracleDeviation);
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
        rfq.taker_escrow = 0;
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
        rfq.taker_escrow = 0;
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
    extern crate std;
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, Ledger},
        token::StellarAssetClient,
    };

    fn test_env() -> Env {
        Env::new_with_config(soroban_sdk::testutils::EnvTestConfig {
            capture_snapshot_at_drop: false,
        })
    }

    fn setup(env: &Env, makers: &Vec<Address>) -> (Address, Address, Address) {
        env.mock_all_auths();
        env.ledger().set_timestamp(1_000);
        let taker = Address::generate(env);
        let sell = env
            .register_stellar_asset_contract_v2(taker.clone())
            .address();
        let buy_asset = env.register_stellar_asset_contract_v2(taker.clone());
        buy_asset
            .issuer()
            .set_flag(soroban_sdk::testutils::IssuerFlags::RevocableFlag);
        let buy = buy_asset.address();
        StellarAssetClient::new(env, &sell).mint(&taker, &1_000);
        let contract = env.register(SealQuote, ());
        SealQuoteClient::new(env, &contract).open_rfq(
            &1,
            &taker,
            &sell,
            &buy,
            &1_000,
            &100,
            &100,
            &sell,
            &10,
            &10,
            &10,
            &100,
            &1_000,
            &1_000,
            makers,
            &Address::generate(env),
            &30,
            &500,
        );
        (contract, taker, sell)
    }

    #[test]
    fn finalization_ranks_net_and_breaks_ties_by_commit_order() {
        let env = test_env();
        let makers = [
            Address::generate(&env),
            Address::generate(&env),
            Address::generate(&env),
        ];
        let (contract, taker, sell) = setup(&env, &Vec::from_array(&env, makers.clone()));
        let client = SealQuoteClient::new(&env, &contract);
        let field = U256::from_u32(&env, 1);
        for (maker, receive) in makers.iter().zip([200, 200, 100]) {
            StellarAssetClient::new(&env, &sell).mint(maker, &100);
            let hash = env.as_contract(&contract, || {
                let rfq = get_rfq(&env, 1).unwrap();
                commitment_hash(&env, 1, &rfq, maker, receive, field.clone())
            });
            client.commit(&1, maker, &hash);
        }
        env.ledger().set_timestamp(1_010);
        assert!(client.try_finalize(&1).is_err());
        for (maker, receive) in makers.iter().zip([200, 200, 101]).rev() {
            let revealed = client.reveal(&1, maker, &receive, &field);
            assert_eq!(revealed, maker != &makers[2]);
        }
        env.ledger().set_timestamp(1_020);
        assert_eq!(client.finalize(&1), Some(makers[0].clone()));
        assert!(client.try_withdraw_refund(&1, &makers[0]).is_err());
        client.withdraw_refund(&1, &makers[1]);
        client.withdraw_refund(&1, &makers[2]);
        assert!(client.try_withdraw_refund(&1, &makers[2]).is_err());
        let token = TokenClient::new(&env, &sell);
        assert_eq!(token.balance(&makers[1]), 100);
        assert_eq!(token.balance(&makers[2]), 90);
        assert_eq!(token.balance(&taker), 10);
        assert_eq!(token.balance(&contract), 1_100);
    }

    #[test]
    fn unfinalized_auction_expires_at_grace_boundary_and_refunds_once() {
        let env = test_env();
        let (contract, taker, sell) = setup(&env, &vec![&env, Address::generate(&env)]);
        let client = SealQuoteClient::new(&env, &contract);
        env.ledger().set_timestamp(1_029);
        assert!(client.try_expire(&1).is_err());
        env.ledger().set_timestamp(1_030);
        client.expire(&1);
        client.withdraw_refund(&1, &taker);
        assert!(client.try_withdraw_refund(&1, &taker).is_err());
        assert_eq!(TokenClient::new(&env, &sell).balance(&taker), 1_000);
        assert_eq!(TokenClient::new(&env, &sell).balance(&contract), 0);
    }
    #[test]
    fn rejects_unlisted_makers_and_finalizes_ten_bids_within_host_limits() {
        let env = test_env();
        let mut makers = Vec::new(&env);
        for _ in 0..MAX_MAKERS {
            makers.push_back(Address::generate(&env));
        }
        let (contract, _, sell) = setup(&env, &makers);
        let client = SealQuoteClient::new(&env, &contract);
        let outsider = Address::generate(&env);
        let salt = U256::from_u32(&env, 1);
        assert_eq!(
            client.try_commit(&1, &outsider, &salt),
            Err(Ok(Error::MakerNotEligible))
        );
        for (i, maker) in makers.iter().enumerate() {
            let receive = 200 + i as i128;
            StellarAssetClient::new(&env, &sell).mint(&maker, &100);
            let hash = env.as_contract(&contract, || {
                commitment_hash(
                    &env,
                    1,
                    &get_rfq(&env, 1).unwrap(),
                    &maker,
                    receive,
                    salt.clone(),
                )
            });
            client.commit(&1, &maker, &hash);
        }
        env.ledger().set_timestamp(1_010);
        for (i, maker) in makers.iter().enumerate() {
            assert!(client.reveal(&1, &maker, &(200 + i as i128), &salt));
        }
        env.ledger().set_timestamp(1_020);
        assert_eq!(client.finalize(&1), makers.last());
        std::println!("{:?}", env.cost_estimate().resources());
    }

    #[test]
    fn trusted_price_is_required_and_a_failed_second_transfer_rolls_back() {
        let env = test_env();
        let maker = Address::generate(&env);
        let (contract, taker, sell) = setup(&env, &vec![&env, maker.clone()]);
        let client = SealQuoteClient::new(&env, &contract);
        let buy = client.get_rfq_view(&1).buy_token;
        let buy_admin = StellarAssetClient::new(&env, &buy);
        buy_admin.mint(&maker, &200);
        buy_admin.mint(&taker, &1);
        StellarAssetClient::new(&env, &sell).mint(&maker, &100);
        let salt = U256::from_u32(&env, 1);
        let hash = env.as_contract(&contract, || {
            commitment_hash(
                &env,
                1,
                &get_rfq(&env, 1).unwrap(),
                &maker,
                200,
                salt.clone(),
            )
        });
        client.commit(&1, &maker, &hash);
        env.ledger().set_timestamp(1_010);
        assert!(client.reveal(&1, &maker, &200, &salt));
        env.ledger().set_timestamp(1_020);
        client.finalize(&1);
        assert_eq!(client.try_settle(&1), Err(Ok(Error::OracleStale)));
        env.set_auths(&[]);
        assert!(client.try_publish_price(&1, &1_980_000, &1_020).is_err());
        env.mock_all_auths();
        assert_eq!(
            client.try_publish_price(&1, &1_980_000, &989),
            Err(Ok(Error::OracleStale))
        );
        client.publish_price(&1, &1_980_000, &1_020);
        assert_eq!(
            client.try_publish_price(&1, &1_980_000, &1_020),
            Err(Ok(Error::OracleStale))
        );

        buy_admin.set_authorized(&taker, &false);
        assert!(client.try_settle(&1).is_err());
        let buy_token = TokenClient::new(&env, &buy);
        let sell_token = TokenClient::new(&env, &sell);
        assert_eq!(buy_token.balance(&maker), 200);
        assert_eq!(buy_token.balance(&contract), 0);
        assert_eq!(buy_token.balance(&taker), 1);
        assert_eq!(sell_token.balance(&contract), 1_100);
        assert_eq!(client.get_phase(&1), Status::Finalized);

        buy_admin.set_authorized(&taker, &true);
        client.settle(&1);
        assert_eq!(client.get_phase(&1), Status::Settled);
        assert_eq!(buy_token.balance(&taker), 199);
        assert_eq!(sell_token.balance(&maker), 1_100);
        assert!(client.try_settle(&1).is_err());
    }
    #[test]
    fn matches_typescript_testnet_commitment_vector() {
        let env = test_env();
        let address = |value| Address::from_string(&soroban_sdk::String::from_str(&env, value));
        let contract = address("CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526");
        let maker = address("GABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEJXA");
        let (fixture, _, _) = setup(&env, &vec![&env, maker.clone()]);
        let mut rfq = SealQuoteClient::new(&env, &fixture).get_rfq_view(&1);
        rfq.sell_token = address("CABQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGCK3");
        rfq.buy_token = address("CACAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAINCW");
        let passphrase = soroban_sdk::Bytes::from_slice(&env, b"Test SDF Network ; September 2015");
        env.ledger()
            .set_network_id(env.crypto().sha256(&passphrase).to_bytes().to_array());
        env.register_at(&contract, SealQuote, ());
        let hash = env.as_contract(&contract, || {
            commitment_hash(&env, 42, &rfq, &maker, 200, U256::from_u32(&env, 5))
        });
        assert_eq!(
            hash.to_be_bytes(),
            soroban_sdk::Bytes::from_array(
                &env,
                &[
                    0x02, 0x99, 0x29, 0x27, 0x66, 0x77, 0xfe, 0x7c, 0xd3, 0x88, 0xa8, 0xfb, 0xeb,
                    0x4a, 0x2d, 0x55, 0xc0, 0x48, 0xc3, 0x40, 0x38, 0x94, 0x73, 0x64, 0xbf, 0x75,
                    0xd6, 0xaa, 0xcc, 0xb4, 0xe8, 0x20,
                ]
            )
        );
    }
}
