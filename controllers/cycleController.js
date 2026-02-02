const RewardCycle = require('../models/RewardCycle');
const UserReward = require('../models/UserReward');

/**
 * Get active reward cycle
 */
exports.getActiveCycle = async (req, res) => {
  try {
    const cycle = await RewardCycle.findOne({ isActive: true });
    
    if (!cycle) {
      return res.status(404).json({
        success: false,
        message: 'No active reward cycle',
      });
    }

    res.status(200).json({
      success: true,
      data: cycle,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching active cycle',
      error: error.message,
    });
  }
};

/**
 * Get all reward cycles
 */
exports.getAllCycles = async (req, res) => {
  try {
    const { limit = 50, page = 1 } = req.query;

    const cycles = await RewardCycle.find()
      .sort({ cycleNumber: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await RewardCycle.countDocuments();

    res.status(200).json({
      success: true,
      data: cycles,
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
      message: 'Error fetching cycles',
      error: error.message,
    });
  }
};

/**
 * Create new reward cycle (admin)
 */
exports.createCycle = async (req, res) => {
  try {
    const { startDate, endDate } = req.body;

    // Deactivate current cycle
    await RewardCycle.updateMany({ isActive: true }, { isActive: false });

    // Get next cycle number
    const cycleCount = await RewardCycle.countDocuments();
    const cycleNumber = cycleCount + 1;

    const cycle = await RewardCycle.create({
      cycleNumber,
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      isActive: true,
    });

    res.status(201).json({
      success: true,
      data: cycle,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating cycle',
      error: error.message,
    });
  }
};

/**
 * Get cycle statistics
 */
exports.getCycleStats = async (req, res) => {
  try {
    const { cycleId } = req.params;

    const cycle = await RewardCycle.findById(cycleId);
    if (!cycle) {
      return res.status(404).json({
        success: false,
        message: 'Cycle not found',
      });
    }

    const stats = await UserReward.aggregate([
      { $match: { rewardCycle: cycle._id } },
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          totalBuyAmount: { $sum: '$totalBuyAmount' },
          totalBuyCount: { $sum: '$buyCount' },
          totalRewards: { $sum: '$totalRewardAmount' },
          totalClaimed: { $sum: '$claimedAmount' },
          totalPending: { $sum: '$pendingAmount' },
          totalReferralRewards: { $sum: '$referralRewards.total' },
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        cycle,
        statistics: stats[0] || {},
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching cycle statistics',
      error: error.message,
    });
  }
};
