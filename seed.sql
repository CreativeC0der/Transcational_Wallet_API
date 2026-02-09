-- =========================
-- 1. ASSET TYPES
-- =========================
CREATE TABLE asset_types (
    id SERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

INSERT INTO
    asset_types (code, name)
VALUES
    ('GOLD', 'Gold Coins'),
    ('LOYALTY', 'Loyalty Points');

-- =========================
-- 2. USERS
-- =========================
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

INSERT INTO
    users (name)
VALUES
    ('UserA'),
    ('UserB');

-- =========================
-- 3. WALLETS (SOURCE OF TRUTH)
-- =========================
-- owner_type: USER | SYSTEM
-- owner_id:
--   - USER   → users.id
--   - SYSTEM → NULL (identified by system_name)
CREATE TABLE wallets (
    id SERIAL PRIMARY KEY,
    owner_type TEXT NOT NULL CHECK (owner_type IN ('USER', 'SYSTEM')),
    owner_id INTEGER NULL,
    system_name TEXT NULL,
    asset_type_id INTEGER NOT NULL,
    balance BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT fk_wallet_asset FOREIGN KEY (asset_type_id) REFERENCES asset_types(id),
    CONSTRAINT chk_wallet_owner CHECK (
        (
            owner_type = 'USER'
            AND owner_id IS NOT NULL
            AND system_name IS NULL
        )
        OR (
            owner_type = 'SYSTEM'
            AND owner_id IS NULL
            AND system_name IS NOT NULL
        )
    ),
    CONSTRAINT uq_wallet UNIQUE (owner_type, owner_id, system_name, asset_type_id),
    CONSTRAINT chk_balance_non_negative CHECK (balance >= 0)
);

-- =========================
-- 4. SYSTEM WALLETS
-- =========================
-- Gold Treasury
INSERT INTO
    wallets (owner_type, system_name, asset_type_id, balance)
SELECT
    'SYSTEM',
    'GOLD_TREASURY',
    id,
    1000000
FROM
    asset_types
WHERE
    code = 'GOLD';

-- Loyalty Point Pool
INSERT INTO
    wallets (owner_type, system_name, asset_type_id, balance)
SELECT
    'SYSTEM',
    'LOYALTY_POOL',
    id,
    500000
FROM
    asset_types
WHERE
    code = 'LOYALTY';

-- =========================
-- 5. USER WALLETS
-- =========================
-- UserA wallets
INSERT INTO
    wallets (owner_type, owner_id, asset_type_id, balance)
SELECT
    'USER',
    u.id,
    a .id,
    100
FROM
    users u,
    asset_types a
WHERE
    u.name = 'UserA'
    AND a .code = 'GOLD';

INSERT INTO
    wallets (owner_type, owner_id, asset_type_id, balance)
SELECT
    'USER',
    u.id,
    a .id,
    50
FROM
    users u,
    asset_types a
WHERE
    u.name = 'UserA'
    AND a .code = 'LOYALTY';

-- UserB wallets
INSERT INTO
    wallets (owner_type, owner_id, asset_type_id, balance)
SELECT
    'USER',
    u.id,
    a .id,
    200
FROM
    users u,
    asset_types a
WHERE
    u.name = 'UserB'
    AND a .code = 'GOLD';

INSERT INTO
    wallets (owner_type, owner_id, asset_type_id, balance)
SELECT
    'USER',
    u.id,
    a .id,
    75
FROM
    users u,
    asset_types a
WHERE
    u.name = 'UserB'
    AND a .code = 'LOYALTY';

-- =========================
-- 6. LEDGER (DOUBLE-ENTRY)
-- =========================
CREATE TABLE ledger_entries (
    id SERIAL PRIMARY KEY,
    wallet_id INTEGER NOT NULL,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('TOPUP', 'SPEND', 'BONUS')),
    amount BIGINT NOT NULL,
    transaction_ref TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT fk_ledger_wallet FOREIGN KEY (wallet_id) REFERENCES wallets(id)
);

-- =========================
-- 7. IDEMPOTENCY
-- =========================
CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    request_hash TEXT NOT NULL,
    response JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

COMMIT;