const express = require('express');
const router = express.Router();
const {
  getUserReferrals,
  getReferralLeaderboard,
  getUserByReferralCode,
  storeReferrer,
  getReferralTree,
} = require('../controllers/referralController');

// Store referrer for a user (frontend: user address + referrer address → referral tree)
router.post('/store', storeReferrer);

// Get referral tree (address array) for a user
router.get('/user/:walletAddress/tree', getReferralTree);

// Get user referral information
router.get('/user/:walletAddress', getUserReferrals);

// Get referral leaderboard
router.get('/leaderboard', getReferralLeaderboard);

// Get user by referral code
router.get('/code/:referralCode', getUserByReferralCode);

module.exports = router;
