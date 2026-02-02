const UserReward = require('../models/UserReward');
const User = require('../models/User');
const RewardCycle = require('../models/RewardCycle');
const Transaction = require('../models/Transaction');
const { checkReferralBoostStatus } = require('../utils/referralHelper');
const { isValidWalletAddress } = require('../config/solana');

/**
 * Get user reward details for current cycle
 */
exports.getUserRewards = async (req, res) => {
  try {
    const { walletAddress } = req.params;

    if (!isValidWalletAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Solana wallet address',
      });
    }

    const user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const activeCycle = await RewardCycle.findOne({ isActive: true });
    if (!activeCycle) {
      return res.status(404).json({
        success: false,
        message: 'No active reward cycle',
      });
    }

    let userReward = await UserReward.findOne({
      user: user._id,
      rewardCycle: activeCycle._id,
    });

    // Check referral boost status
    if (userReward) {
      const hasBoost = await checkReferralBoostStatus(user._id);
      if (hasBoost !== userReward.hasReferralBoost) {
        userReward.hasReferralBoost = hasBoost;
        if (hasBoost) {
          userReward.referralBoostPercent = 1;
          userReward.rewardPercent += 1;
        }
        await userReward.save();
      }
    }

    if (!userReward) {
      // Return default values if no reward record exists
      return res.status(200).json({
        success: true,
        data: {
          walletAddress: user.walletAddress,
          cycleNumber: activeCycle.cycleNumber,
          totalBuyAmount: 0,
          buyCount: 0,
          currentStage: 1,
          rewardPercent: 5,
          totalRewardAmount: 0,
          claimedAmount: 0,
          pendingAmount: 0,
          referralRewards: {
            level1: 0,
            level2: 0,
            level3: 0,
            level4: 0,
            level5: 0,
            total: 0,
          },
          hasReferralBoost: false,
          referralBoostPercent: 0,
        },
      });
    }

    res.status(200).json({
      success: true,
      data: userReward,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user rewards',
      error: error.message,
    });
  }
};

/**
 * Claim rewards
 */
exports.claimRewards = async (req, res) => {
  try {
    const { walletAddress, amount, solanaTxHash } = req.body;

    if (!walletAddress || !amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Wallet address and valid amount are required',
      });
    }

    if (!isValidWalletAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Solana wallet address',
      });
    }

    const user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const activeCycle = await RewardCycle.findOne({ isActive: true });
    if (!activeCycle) {
      return res.status(404).json({
        success: false,
        message: 'No active reward cycle',
      });
    }

    const userReward = await UserReward.findOne({
      user: user._id,
      rewardCycle: activeCycle._id,
    });

    if (!userReward) {
      return res.status(404).json({
        success: false,
        message: 'No rewards available to claim',
      });
    }

    if (amount > userReward.pendingAmount) {
      return res.status(400).json({
        success: false,
        message: 'Claim amount exceeds pending rewards',
      });
    }

    // Check for duplicate transaction
    if (solanaTxHash) {
      const existingTx = await Transaction.findOne({ solanaTxHash });
      if (existingTx) {
        return res.status(400).json({
          success: false,
          message: 'Transaction already recorded',
        });
      }
    }

    // Create claim transaction
    const transaction = await Transaction.create({
      user: user._id,
      walletAddress: walletAddress.toLowerCase(),
      transactionType: 'CLAIM',
      amount,
      solanaTxHash,
      rewardCycle: activeCycle._id,
    });

    // Update claimed amount
    userReward.claimedAmount += amount;
    userReward.pendingAmount = 
      userReward.totalRewardAmount + 
      userReward.referralRewards.total - 
      userReward.claimedAmount;

    await userReward.save();

    res.status(200).json({
      success: true,
      message: 'Rewards claimed successfully',
      data: {
        transaction,
        userReward: {
          claimedAmount: userReward.claimedAmount,
          pendingAmount: userReward.pendingAmount,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error claiming rewards',
      error: error.message,
    });
  }
};

/**
 * Get all user rewards for a cycle (admin)
 */
exports.getAllRewards = async (req, res) => {
  try {
    const { cycleId, limit = 50, page = 1 } = req.query;

    const query = {};
    if (cycleId) {
      query.rewardCycle = cycleId;
    } else {
      const activeCycle = await RewardCycle.findOne({ isActive: true });
      if (activeCycle) {
        query.rewardCycle = activeCycle._id;
      }
    }

    const rewards = await UserReward.find(query)
      .populate('user', 'walletAddress referralCode totalReferrals')
      .populate('rewardCycle', 'cycleNumber')
      .sort({ totalRewardAmount: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await UserReward.countDocuments(query);

    res.status(200).json({
      success: true,
      data: rewards,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching rewards',
      error: error.message,
    });
  }
};

/**
 * Get reward statistics
 */
exports.getRewardStats = async (req, res) => {
  try {
    const activeCycle = await RewardCycle.findOne({ isActive: true });
    if (!activeCycle) {
      return res.status(404).json({
        success: false,
        message: 'No active reward cycle',
      });
    }

    const stats = await UserReward.aggregate([
      { $match: { rewardCycle: activeCycle._id } },
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          totalBuyAmount: { $sum: '$totalBuyAmount' },
          totalRewards: { $sum: '$totalRewardAmount' },
          totalClaimed: { $sum: '$claimedAmount' },
          totalPending: { $sum: '$pendingAmount' },
          totalReferralRewards: { $sum: '$referralRewards.total' },
          avgStage: { $avg: '$currentStage' },
        },
      },
    ]);

    const stageDistribution = await UserReward.aggregate([
      { $match: { rewardCycle: activeCycle._id } },
      {
        $group: {
          _id: '$currentStage',
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        cycle: activeCycle,
        statistics: stats[0] || {},
        stageDistribution,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching reward statistics',
      error: error.message,
    });
  }
};
