const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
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
    transactionType: {
      type: String,
      enum: ['BUY', 'SELL', 'CLAIM'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    solanaTxHash: {
      type: String,
      unique: true,
      sparse: true,
    },
    rewardCycle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RewardCycle',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ walletAddress: 1, transactionType: 1 });
transactionSchema.index({ rewardCycle: 1 });
transactionSchema.index({ solanaTxHash: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
