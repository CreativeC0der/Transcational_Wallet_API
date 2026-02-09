const { type } = require('os');
const pool = require('../db');
const walletService = require('../services/walletService');
const { z } = require('zod');

// Zod schemas for validation (empty for now)
const topupSchema = z.object({
    userID: z.number().int(),
    amount: z.number().positive(),
    key: z.uuid()
});
const bonusSchema = z.object({
    userID: z.number().int(),
    amount: z.number().positive(),
    key: z.uuid()
});
const spendSchema = z.object({
    userID: z.number().int(),
    amount: z.number().positive(),
    key: z.uuid(),
    type: z.enum(['GOLD', 'LOYALTY'])
});

exports.topup = async (req, res) => {
    try {
        // request body validation with topupSchema
        const validation = topupSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ error: 'Invalid request body', issues: validation.error.issues });
        }
        response = await walletService.topup(validation.data);
        res.status(200).json({ message: 'Topup endpoint', response });
    } catch (error) {
        console.error('Error in topup controller:', error);
        res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
};

exports.bonus = async (req, res) => {
    try {
        // request body validation with bonusSchema
        const validation = bonusSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ error: 'Invalid request body', issues: validation.error.issues });
        }
        const response = await walletService.bonus(validation.data);
        res.status(200).json({ message: 'Bonus endpoint', response });
    } catch (error) {
        console.error('Error in bonus controller:', error);
        res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
};

exports.spend = async (req, res) => {
    try {
        // request body validation with spendSchema
        const validation = spendSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ error: 'Invalid request body', issues: validation.error.issues });
        }
        const response = await walletService.spend(validation.data);
        res.status(200).json({ message: 'Spend endpoint', response });
    } catch (error) {
        console.error('Error in spend controller:', error);
        res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
};
