const Transaction = require('../models/Transaction');
const User = require('../models/User');
const UserReward = require('../models/UserReward');
const RewardCycle = require('../models/RewardCycle');
const Referral = require('../models/Referral');
const {
  calculateRewardStage,
  calculateBaseReward,
  calculateReferralReward,
  applyReferralBoost,
} = require('../utils/rewardCalculator');
const {
  getReferralChain,
  activateReferralBoost,
  checkReferralBoostStatus,
  createReferralRelationships,
} = require('../utils/referralHelper');
const { isValidWalletAddress } = require('../config/solana');

/**
 * Record a BUY transaction
 * This updates user rewards and referral rewards
 */
exports.recordBuyTransaction = async (req, res) => {
  try {
    const { walletAddress, amount, solanaTxHash, referralCode } = req.body;

    // Validate inputs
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

    // Get or create user
    let user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
    if (!user) {
      // Generate unique referral code
      let userReferralCode = `REF${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
      
      // Ensure referral code is unique
      let codeExists = await User.findOne({ referralCode: userReferralCode });
      while (codeExists) {
        userReferralCode = `REF${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
        codeExists = await User.findOne({ referralCode: userReferralCode });
      }
      
      user = await User.create({
        walletAddress: walletAddress.toLowerCase(),
        referralCode: userReferralCode,
      });

      // Handle referral if provided in request
      if (referralCode) {
        const activeCycle = await RewardCycle.findOne({ isActive: true });
        if (activeCycle) {
          await createReferralRelationships(
            user._id,
            referralCode,
            activeCycle._id
          );
        }
      }
    }

    // Get active reward cycle
    let activeCycle = await RewardCycle.findOne({ isActive: true });
    if (!activeCycle) {
      // Create new cycle if none exists
      const cycleCount = await RewardCycle.countDocuments();
      activeCycle = await RewardCycle.create({
        cycleNumber: cycleCount + 1,
        startDate: new Date(),
        endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        isActive: true,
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

    // Create transaction record
    const transaction = await Transaction.create({
      user: user._id,
      walletAddress: walletAddress.toLowerCase(),
      transactionType: 'BUY',
      amount,
      solanaTxHash,
      rewardCycle: activeCycle._id,
    });

    // Get or create user reward record for this cycle
    let userReward = await UserReward.findOne({
      user: user._id,
      rewardCycle: activeCycle._id,
    });

    if (!userReward) {
      userReward = await UserReward.create({
        user: user._id,
        walletAddress: walletAddress.toLowerCase(),
        rewardCycle: activeCycle._id,
        totalBuyAmount: 0,
        buyCount: 0,
      });
    }

    // Update user reward stats
    userReward.totalBuyAmount += amount;
    userReward.buyCount += 1;

    // Calculate new reward stage
    const { stage, percent } = calculateRewardStage(
      userReward.totalBuyAmount,
      userReward.buyCount
    );
    userReward.currentStage = stage;
    userReward.rewardPercent = percent;

    // Check referral boost status
    const hasBoost = await checkReferralBoostStatus(user._id);
    userReward.hasReferralBoost = hasBoost;
    if (hasBoost) {
      userReward.rewardPercent = applyReferralBoost(percent, true);
      userReward.referralBoostPercent = 1;
    }

    // Calculate base reward
    const baseReward = calculateBaseReward(
      userReward.totalBuyAmount,
      userReward.rewardPercent
    );
    userReward.totalRewardAmount = baseReward;
    userReward.pendingAmount = userReward.totalRewardAmount - userReward.claimedAmount;

    await userReward.save();

    // Calculate and update referral rewards
    await updateReferralRewards(user._id, amount, activeCycle._id);

    // Activate referral boost if user has referrals
    if (user.totalReferrals > 0 && !hasBoost) {
      await activateReferralBoost(user._id);
      userReward.hasReferralBoost = true;
      userReward.referralBoostPercent = 1;
      userReward.rewardPercent = applyReferralBoost(percent, true);
      await userReward.save();
    }

    res.status(201).json({
      success: true,
      data: {
        transaction,
        userReward: {
          totalBuyAmount: userReward.totalBuyAmount,
          buyCount: userReward.buyCount,
          currentStage: userReward.currentStage,
          rewardPercent: userReward.rewardPercent,
          totalRewardAmount: userReward.totalRewardAmount,
          pendingAmount: userReward.pendingAmount,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error recording buy transaction',
      error: error.message,
    });
  }
};

/**
 * Update referral rewards for all levels (1-7).
 * Writes to User (totalReferralReward, referralRewards.levelXReward) and optionally UserReward/Referral.
 */
async function updateReferralRewards(userId, buyAmount, rewardCycleId) {
  const referralChain = await getReferralChain(userId);

  for (const link of referralChain) {
    const referralReward = calculateReferralReward(buyAmount, link.level);
    const levelRewardKey = `referralRewards.level${link.level}Reward`;

    // Update User schema: totalReferralReward and per-level reward
    await User.findByIdAndUpdate(link.userId, {
      $inc: {
        totalReferralReward: referralReward,
        [levelRewardKey]: referralReward,
      },
    });

    // Update UserReward for referrer (cycle-based stats)
    let referrerReward = await UserReward.findOne({
      user: link.userId,
      rewardCycle: rewardCycleId,
    });

    if (!referrerReward) {
      const referrer = await User.findById(link.userId);
      if (referrer) {
        referrerReward = await UserReward.create({
          user: link.userId,
          walletAddress: referrer.walletAddress,
          rewardCycle: rewardCycleId,
        });
      } else {
        continue;
      }
    }

    const levelKey = `level${link.level}`;
    referrerReward.referralRewards[levelKey] += referralReward;
    referrerReward.referralRewards.total += referralReward;
    referrerReward.pendingAmount =
      referrerReward.totalRewardAmount -
      referrerReward.claimedAmount +
      referrerReward.referralRewards.total;

    await referrerReward.save();

    // Update Referral record
    await Referral.findOneAndUpdate(
      {
        referrer: link.userId,
        referred: userId,
        rewardCycle: rewardCycleId,
        level: link.level,
      },
      {
        $inc: { totalRewardEarned: referralReward },
      },
      { upsert: true, new: true }
    );
  }
}

/**
 * Get user transactions
 */
exports.getUserTransactions = async (req, res) => {
  try {
    const { walletAddress } = req.params;
    const { type, limit = 50, page = 1 } = req.query;

    const query = { walletAddress: walletAddress.toLowerCase() };
    if (type) {
      query.transactionType = type.toUpperCase();
    }

    const transactions = await Transaction.find(query)
      .populate('user', 'walletAddress')
      .populate('rewardCycle', 'cycleNumber')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Transaction.countDocuments(query);

    res.status(200).json({
      success: true,
      data: transactions,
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
      message: 'Error fetching transactions',
      error: error.message,
    });
  }
};

/**
 * Get all transactions (admin)
 */
exports.getAllTransactions = async (req, res) => {
  try {
    const { type, limit = 50, page = 1 } = req.query;

    const query = {};
    if (type) {
      query.transactionType = type.toUpperCase();
    }

    const transactions = await Transaction.find(query)
      .populate('user', 'walletAddress')
      .populate('rewardCycle', 'cycleNumber')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Transaction.countDocuments(query);

    res.status(200).json({
      success: true,
      data: transactions,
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
      message: 'Error fetching transactions',
      error: error.message,
    });
  }
};
