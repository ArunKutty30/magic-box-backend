const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    walletAddress: {
      type: String,
      required: [true, 'Wallet address is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    referralCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    /** Referral address tree: [level1ReferrerAddress, level2, ...] up to 7 levels */
    referralTreeAddresses: {
      type: [String],
      default: [],
    },
    /** Total referral reward earned (sum of level1–level7) */
    totalReferralReward: {
      type: Number,
      default: 0,
    },
    /** Per-level referral rewards earned */
    referralRewards: {
      level1Reward: { type: Number, default: 0 },
      level2Reward: { type: Number, default: 0 },
      level3Reward: { type: Number, default: 0 },
      level4Reward: { type: Number, default: 0 },
      level5Reward: { type: Number, default: 0 },
      level6Reward: { type: Number, default: 0 },
      level7Reward: { type: Number, default: 0 },
    },
    referralLevel: {
      type: Number,
      default: 0, // 0 means not referred, 1-7 for referral levels
    },
    totalReferrals: {
      type: Number,
      default: 0,
    },
    activeReferralBoost: {
      isActive: {
        type: Boolean,
        default: false,
      },
      activatedAt: {
        type: Date,
      },
      expiresAt: {
        type: Date,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
userSchema.index({ walletAddress: 1 });
userSchema.index({ referralCode: 1 });
userSchema.index({ referredBy: 1 });

module.exports = mongoose.model('User', userSchema);
