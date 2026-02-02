const mongoose = require('mongoose');

const referralSchema = new mongoose.Schema(
  {
    referrer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    referred: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    level: {
      type: Number,
      required: true,
      min: 1,
      max: 7,
    },
    rewardCycle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RewardCycle',
      required: true,
    },
    totalRewardEarned: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
referralSchema.index({ referrer: 1, rewardCycle: 1 });
referralSchema.index({ referred: 1 });
referralSchema.index({ level: 1 });

module.exports = mongoose.model('Referral', referralSchema);
