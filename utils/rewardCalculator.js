

const REWARD_STAGES = [
  { min: 0, max: 500000, percent: 5, stage: 1 }, // Stage 1: 0 - 500K (default)
  { min: 500000, max: 5000000, percent: 5, stage: 1 }, // Stage 1: 500K - 5M
  { min: 5000000, max: 10000000, percent: 7, stage: 2 }, // Stage 2: 5M - 10M
  { min: 10000000, max: 15000000, percent: 8, stage: 3 }, // Stage 3: 10M - 15M
  { min: 15000000, max: 20000000, percent: 9, stage: 4 }, // Stage 4: 15M - 20M
  { min: 20000000, max: Infinity, percent: 10, stage: 5 }, // Stage 5: 20M+
];

const MIN_BUY_COUNT_FOR_STAGE_UPGRADE = 5;
const DEFAULT_REWARD_PERCENT = 5; // Stage 1 default

/**
 * Calculate reward stage and percentage based on total buy amount and buy count
 * @param {number} totalBuyAmount - Sum of all buy amounts in cycle
 * @param {number} buyCount - Total number of buys in cycle
 * @returns {Object} { stage, percent }
 */
function calculateRewardStage(totalBuyAmount, buyCount) {
  // If buyCount < 5, always return Stage 1 (5%)
  if (buyCount < MIN_BUY_COUNT_FOR_STAGE_UPGRADE) {
    return {
      stage: 1,
      percent: DEFAULT_REWARD_PERCENT,
    };
  }

  // If buyCount >= 5, calculate stage based on total buy amount
  for (let i = REWARD_STAGES.length - 1; i >= 0; i--) {
    const stageConfig = REWARD_STAGES[i];
    if (totalBuyAmount >= stageConfig.min) {
      return {
        stage: stageConfig.stage,
        percent: stageConfig.percent,
      };
    }
  }

  // Fallback to Stage 1
  return {
    stage: 1,
    percent: DEFAULT_REWARD_PERCENT,
  };
}

/**
 * Calculate base reward amount
 * @param {number} totalBuyAmount - Total buy amount
 * @param {number} rewardPercent - Reward percentage
 * @returns {number} Base reward amount
 */
function calculateBaseReward(totalBuyAmount, rewardPercent) {
  return (totalBuyAmount * rewardPercent) / 100;
}

/**
 * Calculate referral rewards
 * @param {number} totalBuyAmount - Total buy amount of referred user
 * @param {number} level - Referral level (1-7)
 * @returns {number} Referral reward amount
 */
function calculateReferralReward(totalBuyAmount, level) {
  const referralPercentages = {
    1: 2,    // Level 1 → 2%
    2: 1,    // Level 2 → 1%
    3: 0.5,  // Level 3 → 0.5%
    4: 0.5,  // Level 4 → 0.5%
    5: 0.5,  // Level 5 → 0.5%
    6: 0.25, // Level 6 → 0.25%
    7: 0.25, // Level 7 → 0.25%
  };

  const percent = referralPercentages[level] || 0;
  return (totalBuyAmount * percent) / 100;
}

/**
 * Apply referral boost to reward percentage
 * @param {number} baseRewardPercent - Base reward percentage
 * @param {boolean} hasActiveBoost - Whether user has active referral boost
 * @returns {number} Boosted reward percentage
 */
function applyReferralBoost(baseRewardPercent, hasActiveBoost) {
  if (hasActiveBoost) {
    return baseRewardPercent + 1; // +1% extra reward
  }
  return baseRewardPercent;
}

/**
 * Check if referral boost is active
 * @param {Date} activatedAt - When boost was activated
 * @returns {boolean} Whether boost is still active
 */
function isReferralBoostActive(activatedAt) {
  if (!activatedAt) return false;
  
  const now = new Date();
  const boostDuration = 5 * 24 * 60 * 60 * 1000; // 5 days in milliseconds
  const expiresAt = new Date(activatedAt.getTime() + boostDuration);
  
  return now < expiresAt;
}

module.exports = {
  calculateRewardStage,
  calculateBaseReward,
  calculateReferralReward,
  applyReferralBoost,
  isReferralBoostActive,
  REWARD_STAGES,
  MIN_BUY_COUNT_FOR_STAGE_UPGRADE,
  DEFAULT_REWARD_PERCENT,
};
