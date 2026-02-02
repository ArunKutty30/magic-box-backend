const User = require("../models/User");
const Referral = require("../models/Referral");
const UserReward = require("../models/UserReward");
const RewardCycle = require("../models/RewardCycle");
const { isValidWalletAddress } = require("../config/solana");
const { storeReferrerByAddress } = require("../utils/referralHelper");

/**
 * Get user referral information
 */
exports.getUserReferrals = async (req, res) => {
  try {
    const { walletAddress } = req.params;

    if (!isValidWalletAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Solana wallet address",
      });
    }

    const user = await User.findOne({
      walletAddress: walletAddress.toLowerCase(),
    });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const activeCycle = await RewardCycle.findOne({ isActive: true });
    const query = { referrer: user._id };
    if (activeCycle) {
      query.rewardCycle = activeCycle._id;
    }

    const referrals = await Referral.find(query)
      .populate("referred", "walletAddress")
      .populate("rewardCycle", "cycleNumber")
      .sort({ level: 1, createdAt: -1 });

    // Group by level
    const referralsByLevel = {
      level1: [],
      level2: [],
      level3: [],
      level4: [],
      level5: [],
    };

    referrals.forEach((ref) => {
      const levelKey = `level${ref.level}`;
      if (referralsByLevel[levelKey]) {
        referralsByLevel[levelKey].push(ref);
      }
    });

    // Get referral rewards summary
    const userReward = activeCycle
      ? await UserReward.findOne({
          user: user._id,
          rewardCycle: activeCycle._id,
        })
      : null;

    res.status(200).json({
      success: true,
      data: {
        user: {
          walletAddress: user.walletAddress,
          referralCode: user.referralCode,
          totalReferrals: user.totalReferrals,
          referralLevel: user.referralLevel,
          activeReferralBoost: user.activeReferralBoost,
          referralTreeAddresses: user.referralTreeAddresses || [],
          totalReferralReward: user.totalReferralReward ?? 0,
          referralRewards: user.referralRewards || {
            level1Reward: 0,
            level2Reward: 0,
            level3Reward: 0,
            level4Reward: 0,
            level5Reward: 0,
            level6Reward: 0,
            level7Reward: 0,
          },
        },
        referrals: referralsByLevel,
        referralRewards: userReward?.referralRewards || {
          level1: 0,
          level2: 0,
          level3: 0,
          level4: 0,
          level5: 0,
          level6: 0,
          level7: 0,
          total: 0,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching referrals",
      error: error.message,
    });
  }
};

/**
 * Get referral leaderboard
 */
exports.getReferralLeaderboard = async (req, res) => {
  try {
    const { limit = 50, page = 1 } = req.query;
    const activeCycle = await RewardCycle.findOne({ isActive: true });

    const query = {};
    if (activeCycle) {
      query.rewardCycle = activeCycle._id;
    }

    const leaderboard = await UserReward.aggregate([
      { $match: query },
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "userInfo",
        },
      },
      { $unwind: "$userInfo" },
      {
        $project: {
          walletAddress: "$userInfo.walletAddress",
          referralCode: "$userInfo.referralCode",
          totalReferrals: "$userInfo.totalReferrals",
          referralRewards: "$referralRewards.total",
          totalRewardAmount: 1,
        },
      },
      { $sort: { referralRewards: -1 } },
      { $limit: parseInt(limit) },
      { $skip: (parseInt(page) - 1) * parseInt(limit) },
    ]);

    const total = await UserReward.countDocuments(query);

    res.status(200).json({
      success: true,
      data: leaderboard,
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
      message: "Error fetching referral leaderboard",
      error: error.message,
    });
  }
};

/**
 * Store referrer for a user (frontend: user address + referrer address).
 * Creates user if not exists, stores referral tree array on the user.
 * POST body: { walletAddress, referrerAddress }
 */
exports.storeReferrer = async (req, res) => {
  try {
    const { walletAddress, referrerAddress } = req.body;

    if (!walletAddress || !referrerAddress) {
      return res.status(400).json({
        success: false,
        message: "walletAddress and referrerAddress are required",
      });
    }

    if (!isValidWalletAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user wallet address",
      });
    }

    if (!isValidWalletAddress(referrerAddress)) {
      return res.status(400).json({
        success: false,
        message: "Invalid referrer wallet address",
      });
    }

    const result = await storeReferrerByAddress(walletAddress, referrerAddress);

    if (result.error) {
      const status =
        result.error === "User already has a referrer attached." ? 409 : 400;
      return res.status(status).json({
        success: false,
        message: result.error,
      });
    }

    res.status(201).json({
      success: true,
      message: "Referrer stored and referral tree updated",
      data: {
        walletAddress: result.user.walletAddress,
        referrerAddress: referrerAddress.toLowerCase(),
        referralTreeAddresses: result.referralTreeAddresses,
        referralLevel: result.user.referralLevel,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error storing referrer",
      error: error.message,
    });
  }
};

/**
 * Get referral tree (address array) for a user
 * GET /api/referrals/user/:walletAddress/tree
 */
exports.getReferralTree = async (req, res) => {
  try {
    const { walletAddress } = req.params;

    if (!isValidWalletAddress(walletAddress)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Solana wallet address",
      });
    }

    const user = await User.findOne({
      walletAddress: walletAddress.toLowerCase(),
    });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const tree =
      user.referralTreeAddresses && user.referralTreeAddresses.length
        ? user.referralTreeAddresses
        : [];

    res.status(200).json({
      success: true,
      data: {
        walletAddress: user.walletAddress,
        referralTreeAddresses: tree,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching referral tree",
      error: error.message,
    });
  }
};

/**
 * Get user by referral code
 */
exports.getUserByReferralCode = async (req, res) => {
  try {
    const { referralCode } = req.params;

    const user = await User.findOne({
      referralCode: referralCode.toUpperCase(),
    });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Referral code not found",
      });
    }

    res.status(200).json({
      success: true,
      data: {
        walletAddress: user.walletAddress,
        referralCode: user.referralCode,
        totalReferrals: user.totalReferrals,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching user by referral code",
      error: error.message,
    });
  }
};
