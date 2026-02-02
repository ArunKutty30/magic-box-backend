const mongoose = require('mongoose');

const userRewardSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    walletAddress: {
      type: String,
      required: true,
      index: true,
    },
    rewardCycle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RewardCycle',
      required: true,
    },
    totalBuyAmount: {
      type: Number,
      default: 0,
    },
    buyCount: {
      type: Number,
      default: 0,
    },
    currentStage: {
      type: Number,
      default: 1, // 1-5
    },
    rewardPercent: {
      type: Number,
      default: 5, // 5% to 10%
    },
    referralRewards: {
      level1: { type: Number, default: 0 },
      level2: { type: Number, default: 0 },
      level3: { type: Number, default: 0 },
      level4: { type: Number, default: 0 },
      level5: { type: Number, default: 0 },
      level6: { type: Number, default: 0 },
      level7: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    totalRewardAmount: {
      type: Number,
      default: 0,
    },
    claimedAmount: {
      type: Number,
      default: 0,
    },
    pendingAmount: {
      type: Number,
      default: 0,
    },
    hasReferralBoost: {
      type: Boolean,
      default: false,
    },
    referralBoostPercent: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
userRewardSchema.index({ user: 1, rewardCycle: 1 }, { unique: true });
userRewardSchema.index({ walletAddress: 1, rewardCycle: 1 });
userRewardSchema.index({ rewardCycle: 1 });

module.exports = mongoose.model('UserReward', userRewardSchema);
