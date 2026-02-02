const mongoose = require('mongoose');

const rewardCycleSchema = new mongoose.Schema(
  {
    cycleNumber: {
      type: Number,
      required: true,
      unique: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    totalVolume: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('RewardCycle', rewardCycleSchema);
