const express = require('express');
const router = express.Router();
const {
  getUserRewards,
  claimRewards,
  getAllRewards,
  getRewardStats,
} = require('../controllers/rewardController');

// Get user rewards for current cycle
router.get('/user/:walletAddress', getUserRewards);

// Claim rewards
router.post('/claim', claimRewards);

// Get all rewards (admin)
router.get('/', getAllRewards);

// Get reward statistics
router.get('/stats', getRewardStats);

module.exports = router;
