-- SealQuote initial schema (PostgreSQL 17)
-- NOTE: delivered for the documented data model; the local-sim runtime currently
-- persists to .data/store.json and this migration has not been executed here.

CREATE TABLE organization (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('treasury', 'maker', 'protocol')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE membership (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organization(id),
  name TEXT NOT NULL,
  email TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'trader', 'risk', 'approver', 'maker')),
  title TEXT NOT NULL,
  account_id TEXT NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX membership_org_idx ON membership(organization_id);

CREATE TABLE asset (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  issuer TEXT,
  decimals INTEGER NOT NULL DEFAULT 7,
  label TEXT NOT NULL,
  network TEXT NOT NULL
);

CREATE TABLE counterparty (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organization(id),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('approved', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX counterparty_org_idx ON counterparty(organization_id);

CREATE TABLE rfq (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organization(id),
  taker_account_id TEXT NOT NULL,
  sell_asset_id TEXT NOT NULL REFERENCES asset(id),
  buy_asset_id TEXT NOT NULL REFERENCES asset(id),
  sell_amount NUMERIC(39,0) NOT NULL CHECK (sell_amount > 0),
  min_receive NUMERIC(39,0) NOT NULL CHECK (min_receive > 0),
  maker_collateral NUMERIC(39,0) NOT NULL CHECK (maker_collateral > 0),
  maker_collateral_asset_id TEXT NOT NULL REFERENCES asset(id),
  fee_bps INTEGER NOT NULL CHECK (fee_bps BETWEEN 0 AND 500),
  non_reveal_penalty_bps INTEGER NOT NULL CHECK (non_reveal_penalty_bps BETWEEN 0 AND 5000),
  winner_default_penalty_bps INTEGER NOT NULL CHECK (winner_default_penalty_bps BETWEEN 0 AND 5000),
  oracle_max_age_seconds INTEGER NOT NULL,
  oracle_max_deviation_bps INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','open','finalized','settled','defaulted','expired','refundable','closed')),
  opened_at TIMESTAMPTZ NOT NULL,
  commit_ends_at TIMESTAMPTZ NOT NULL,
  reveal_ends_at TIMESTAMPTZ NOT NULL,
  grace_ends_at TIMESTAMPTZ NOT NULL,
  winner_commitment_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CHECK (sell_asset_id <> buy_asset_id),
  CHECK (commit_ends_at > opened_at AND reveal_ends_at > commit_ends_at AND grace_ends_at > reveal_ends_at)
);
CREATE INDEX rfq_org_idx ON rfq(organization_id);
CREATE INDEX rfq_status_idx ON rfq(status);

CREATE TABLE commitment (
  id TEXT PRIMARY KEY,
  rfq_id TEXT NOT NULL REFERENCES rfq(id),
  maker_account_id TEXT NOT NULL,
  commitment_hex TEXT NOT NULL,
  commit_sequence INTEGER NOT NULL,
  receipt_ref TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('committed','revealed','invalid_reveal','not_revealed')),
  receive_amount NUMERIC(39,0),
  revealed_at TIMESTAMPTZ,
  invalid_reason TEXT,
  committed_at TIMESTAMPTZ NOT NULL,
  UNIQUE (rfq_id, maker_account_id),
  UNIQUE (rfq_id, commit_sequence)
);

CREATE TABLE reveal (
  id TEXT PRIMARY KEY,
  commitment_id TEXT NOT NULL REFERENCES commitment(id),
  rfq_id TEXT NOT NULL REFERENCES rfq(id),
  receive_amount NUMERIC(39,0),
  accepted BOOLEAN NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE collateral (
  id TEXT PRIMARY KEY,
  rfq_id TEXT NOT NULL REFERENCES rfq(id),
  party_account_id TEXT NOT NULL,
  asset_id TEXT NOT NULL REFERENCES asset(id),
  amount NUMERIC(39,0) NOT NULL CHECK (amount > 0),
  purpose TEXT NOT NULL CHECK (purpose IN ('taker_sell','maker_collateral')),
  status TEXT NOT NULL CHECK (status IN ('locked','released','settled','slashed')),
  released_to TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE settlement (
  rfq_id TEXT PRIMARY KEY REFERENCES rfq(id),
  tx_hash TEXT NOT NULL,
  ledger_sequence BIGINT NOT NULL,
  settled_at TIMESTAMPTZ NOT NULL,
  receive_amount NUMERIC(39,0) NOT NULL,
  fee NUMERIC(39,0) NOT NULL,
  net_receive NUMERIC(39,0) NOT NULL,
  reference_price TEXT NOT NULL
);

CREATE TABLE oracle_snapshot (
  id BIGSERIAL PRIMARY KEY,
  source TEXT NOT NULL,
  price TEXT NOT NULL,
  decimals INTEGER NOT NULL,
  live BOOLEAN NOT NULL DEFAULT FALSE,
  observed_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ledger_event (
  id TEXT PRIMARY KEY,
  network TEXT NOT NULL,
  contract_id TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  ledger_sequence BIGINT NOT NULL,
  event_index INTEGER NOT NULL,
  type TEXT NOT NULL,
  rfq_id TEXT,
  timestamp TIMESTAMPTZ NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (network, tx_hash, event_index)
);
CREATE INDEX ledger_event_rfq_idx ON ledger_event(rfq_id);
CREATE INDEX ledger_event_sequence_idx ON ledger_event(ledger_sequence);

CREATE TABLE risk_limit (
  organization_id TEXT NOT NULL REFERENCES organization(id),
  asset_id TEXT NOT NULL REFERENCES asset(id),
  max_exposure NUMERIC(39,0) NOT NULL CHECK (max_exposure > 0),
  PRIMARY KEY (organization_id, asset_id)
);

CREATE TABLE audit_event (
  id BIGSERIAL PRIMARY KEY,
  actor_id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('ok','error')),
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_org_idx ON audit_event(organization_id);

CREATE TABLE idempotency_key (
  actor_id TEXT NOT NULL,
  key TEXT NOT NULL,
  status INTEGER NOT NULL,
  response JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, key)
);

CREATE TABLE webhook_subscription (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organization(id),
  url TEXT NOT NULL,
  events TEXT[] NOT NULL,
  secret_ref TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE outbox (
  id BIGSERIAL PRIMARY KEY,
  topic TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ
);
