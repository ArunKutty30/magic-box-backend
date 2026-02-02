const express = require('express');
const router = express.Router();
const {
  recordBuyTransaction,
  getUserTransactions,
  getAllTransactions,
} = require('../controllers/transactionController');

// Record a BUY transaction
router.post('/buy', recordBuyTransaction);

// Get user transactions
router.get('/user/:walletAddress', getUserTransactions);

// Get all transactions (admin)
router.get('/', getAllTransactions);

module.exports = router;
