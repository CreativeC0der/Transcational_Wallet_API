const crypto = require("crypto");
const pool = require('../db');

exports.topup = async (data) => {
    const client = await pool.connect();
    try {
        const hash = crypto
            .createHash("sha256")
            .update(JSON.stringify(data))
            .digest("hex");

        await client.query('BEGIN');

        const assetTypeResult = await client.query(`SELECT * FROM asset_types WHERE code=$1`, ['GOLD']);
        const assetTypeId = assetTypeResult.rows[0].id;

        //user id check
        const user = await client.query(`SELECT * FROM users WHERE id=$1`, [data.userID]);
        if (user.rowCount == 0)
            throw new Error('User not found');

        // Idempotency check

        const idempotencyKeyExists = await client.query(
            'INSERT INTO IDEMPOTENCY_KEYS (key, request_hash,response) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING RETURNING key',
            [data.key, hash, null]
        );

        if (idempotencyKeyExists.rowCount == 0) {
            const existingResponse = await client.query(
                `SELECT request_hash,response FROM IDEMPOTENCY_KEYS WHERE key = $1 FOR UPDATE`,
                [data.key]);

            if (existingResponse.rows[0].request_hash !== hash) {
                throw new Error('Idempotency key conflict: different request data');
            }
            const response = { ...existingResponse.rows[0].response, message: 'Idempotent replay - returning previous response' };
            return response;
        }

        // get wallet ids
        const sysWalletResult = await client.query(`SELECT * from wallets
            WHERE owner_type=$1 AND asset_type_id=$2`, ['SYSTEM', assetTypeId]);

        const userWalletResult = await client.query(`SELECT * from wallets
            WHERE owner_type=$1 AND owner_id=$2 AND asset_type_id=$3`, ['USER', data.userID, assetTypeId]);

        if (sysWalletResult.rowCount == 0 || userWalletResult.rowCount == 0)
            throw new Error('Wallet not found for system or user');

        // deadlock prevention: sort wallet ids and lock in that order
        const walletIds = [sysWalletResult.rows[0].id, userWalletResult.rows[0].id].sort();

        for (const walletId of walletIds) {
            await client.query(`SELECT id FROM wallets WHERE id = $1 FOR UPDATE`, [walletId]);
        }


        // check system wallet balance
        if (sysWalletResult.rows[0].balance < data.amount)
            throw new Error('Insufficient balance');

        // update balances
        await client.query(`UPDATE wallets SET balance = balance - $1
            WHERE id = $2`, [data.amount, sysWalletResult.rows[0].id]);

        await client.query(`UPDATE wallets SET balance = balance + $1
            WHERE id = $2`, [data.amount, userWalletResult.rows[0].id]);

        // record ledger entries
        await client.query(`INSERT INTO ledger_entries (wallet_id, transaction_type, amount, transaction_ref) 
            VALUES ($1, 'TOPUP', $2, $3)`, [sysWalletResult.rows[0].id, -data.amount, data.key]);

        await client.query(`INSERT INTO ledger_entries (wallet_id, transaction_type, amount, transaction_ref) 
            VALUES ($1, 'TOPUP', $2, $3)`, [userWalletResult.rows[0].id, data.amount, data.key]);

        // store response for idempotency
        const response = {
            message: 'Topup successful',
            userID: data.userID,
            amount: data.amount
        };
        await client.query(`UPDATE idempotency_keys SET response = $1 WHERE key = $2`, [response, data.key]);

        await client.query('COMMIT');
        return response;

    } catch (error) {
        client.query('ROLLBACK');
        throw error;
    }
    finally {
        client.release();
    }
};

exports.bonus = async (data) => {
    const client = await pool.connect();
    try {
        const hash = crypto
            .createHash("sha256")
            .update(JSON.stringify(data))
            .digest("hex");

        await client.query('BEGIN');

        const assetTypeResult = await client.query(`SELECT * FROM asset_types WHERE code=$1`, ['LOYALTY']);
        const assetTypeId = assetTypeResult.rows[0].id;

        //user id check
        const user = await client.query(`SELECT * FROM users WHERE id=$1`, [data.userID]);
        if (user.rowCount == 0)
            throw new Error('User not found');

        // Idempotency check
        const idempotencyKeyExists = await client.query(
            'INSERT INTO IDEMPOTENCY_KEYS (key, request_hash,response) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING RETURNING key',
            [data.key, hash, null]
        );

        if (idempotencyKeyExists.rowCount == 0) {
            const existingResponse = await client.query(
                `SELECT request_hash,response FROM IDEMPOTENCY_KEYS WHERE key = $1 FOR UPDATE`,
                [data.key]);

            if (existingResponse.rows[0].request_hash !== hash) {
                throw new Error('Idempotency key conflict: different request data');
            }
            const response = { ...existingResponse.rows[0].response, message: 'Idempotent replay - returning previous response' };
            return response;
        }

        // get wallet ids
        const sysWalletResult = await client.query(`SELECT * from wallets
            WHERE owner_type=$1 AND asset_type_id=$2`, ['SYSTEM', assetTypeId]);

        const userWalletResult = await client.query(`SELECT * from wallets
            WHERE owner_type=$1 AND owner_id=$2 AND asset_type_id=$3`, ['USER', data.userID, assetTypeId]);

        if (sysWalletResult.rowCount == 0 || userWalletResult.rowCount == 0)
            throw new Error('Wallet not found for system or user');

        // deadlock prevention: sort wallet ids and lock in that order
        const walletIds = [sysWalletResult.rows[0].id, userWalletResult.rows[0].id].sort();

        for (const walletId of walletIds) {
            await client.query(`SELECT id FROM wallets WHERE id = $1 FOR UPDATE`, [walletId]);
        }

        // check system wallet balance
        if (sysWalletResult.rows[0].balance < data.amount)
            throw new Error('Insufficient balance');

        // update balances
        await client.query(`UPDATE wallets SET balance = balance - $1
            WHERE id = $2`, [data.amount, sysWalletResult.rows[0].id]);

        await client.query(`UPDATE wallets SET balance = balance + $1
            WHERE id = $2`, [data.amount, userWalletResult.rows[0].id]);

        // record ledger entries
        await client.query(`INSERT INTO ledger_entries (wallet_id, transaction_type, amount, transaction_ref) 
            VALUES ($1, 'BONUS', $2, $3)`, [sysWalletResult.rows[0].id, -data.amount, data.key]);

        await client.query(`INSERT INTO ledger_entries (wallet_id, transaction_type, amount, transaction_ref) 
            VALUES ($1, 'BONUS', $2, $3)`, [userWalletResult.rows[0].id, data.amount, data.key]);

        // store response for idempotency
        const response = {
            message: 'Bonus successful',
            userID: data.userID,
            amount: data.amount
        };
        await client.query(`UPDATE idempotency_keys SET response = $1 WHERE key = $2`, [response, data.key]);

        await client.query('COMMIT');
        return response;

    } catch (error) {
        client.query('ROLLBACK');
        throw error;
    }
    finally {
        client.release();
    }
};

exports.spend = async (data) => {
    const client = await pool.connect();
    try {
        const hash = crypto
            .createHash("sha256")
            .update(JSON.stringify(data))
            .digest("hex");

        await client.query('BEGIN');

        // asset type can be GOLD or LOYALTY
        const assetTypeResult = await client.query(`SELECT * FROM asset_types WHERE code=$1`, [data.type]);
        if (assetTypeResult.rowCount === 0) throw new Error('Asset type not found');
        const assetTypeId = assetTypeResult.rows[0].id;

        // user id check
        const user = await client.query(`SELECT * FROM users WHERE id=$1`, [data.userID]);
        if (user.rowCount == 0)
            throw new Error('User not found');

        // Idempotency check
        const idempotencyKeyExists = await client.query(
            'INSERT INTO IDEMPOTENCY_KEYS (key, request_hash,response) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING RETURNING key',
            [data.key, hash, null]
        );

        if (idempotencyKeyExists.rowCount == 0) {
            const existingResponse = await client.query(
                `SELECT request_hash,response FROM IDEMPOTENCY_KEYS WHERE key = $1 FOR UPDATE`,
                [data.key]);

            if (existingResponse.rows[0].request_hash !== hash) {
                throw new Error('Idempotency key conflict: different request data');
            }
            const response = { ...existingResponse.rows[0].response, message: 'Idempotent replay - returning previous response' };
            return response;
        }

        // get wallet ids
        const userWalletResult = await client.query(`SELECT * from wallets
            WHERE owner_type=$1 AND owner_id=$2 AND asset_type_id=$3`, ['USER', data.userID, assetTypeId]);
        const sysWalletResult = await client.query(`SELECT * from wallets
            WHERE owner_type=$1 AND asset_type_id=$2`, ['SYSTEM', assetTypeId]);

        if (userWalletResult.rowCount == 0 || sysWalletResult.rowCount == 0)
            throw new Error('Wallet not found for user or system');

        // deadlock prevention: sort wallet ids and lock in that order
        const walletIds = [userWalletResult.rows[0].id, sysWalletResult.rows[0].id].sort();
        for (const walletId of walletIds) {
            await client.query(`SELECT id FROM wallets WHERE id = $1 FOR UPDATE`, [walletId]);
        }

        // check user wallet balance
        if (userWalletResult.rows[0].balance < data.amount)
            throw new Error('Insufficient user balance');

        // update balances
        await client.query(`UPDATE wallets SET balance = balance - $1
            WHERE id = $2`, [data.amount, userWalletResult.rows[0].id]);
        await client.query(`UPDATE wallets SET balance = balance + $1
            WHERE id = $2`, [data.amount, sysWalletResult.rows[0].id]);

        // record ledger entries
        await client.query(`INSERT INTO ledger_entries (wallet_id, transaction_type, amount, transaction_ref) 
            VALUES ($1, 'SPEND', $2, $3)`, [userWalletResult.rows[0].id, -data.amount, data.key]);
        await client.query(`INSERT INTO ledger_entries (wallet_id, transaction_type, amount, transaction_ref) 
            VALUES ($1, 'SPEND', $2, $3)`, [sysWalletResult.rows[0].id, data.amount, data.key]);

        // store response for idempotency
        const response = {
            message: 'Spend successful',
            userID: data.userID,
            amount: data.amount,
            type: data.type
        };
        await client.query(`UPDATE idempotency_keys SET response = $1 WHERE key = $2`, [response, data.key]);

        await client.query('COMMIT');
        return response;

    } catch (error) {
        client.query('ROLLBACK');
        throw error;
    }
    finally {
        client.release();
    }
};
