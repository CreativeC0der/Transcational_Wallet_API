const express = require('express');
const router = express.Router();
const walletController = require('./controllers/walletController');

router.post('/wallet/topup', walletController.topup);
router.post('/wallet/bonus', walletController.bonus);
router.post('/wallet/spend', walletController.spend);

module.exports = router;
