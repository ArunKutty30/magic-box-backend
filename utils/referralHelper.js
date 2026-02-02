const User = require("../models/User");
const Referral = require("../models/Referral");

/**
 * Get referral chain for a user (up to 7 levels)
 * @param {string} userId - User ID
 * @returns {Array} Array of referral chain user IDs with levels
 */
async function getReferralChain(userId) {
  const chain = [];
  let currentUserId = userId;
  let level = 1;

  while (level <= 7 && currentUserId) {
    const user = await User.findById(currentUserId).select("referredBy");
    if (!user || !user.referredBy) {
      break;
    }
    chain.push({
      userId: user.referredBy.toString(),
      level: level,
    });
    currentUserId = user.referredBy;
    level++;
  }

  return chain;
}

/**
 * Create referral relationships for a new user
 * @param {string} newUserId - New user ID
 * @param {string} referralCode - Referral code used
 * @param {string} rewardCycleId - Current reward cycle ID
 * @returns {Object} Created referral relationships
 */
async function createReferralRelationships(
  newUserId,
  referralCode,
  rewardCycleId,
) {
  // Find referrer by referral code
  const referrer = await User.findOne({ referralCode });
  if (!referrer) {
    return null;
  }

  // Update new user's referral info
  const newUser = await User.findById(newUserId);
  if (!newUser) {
    return null;
  }

  newUser.referredBy = referrer._id;
  newUser.referralLevel = 1;
  await newUser.save();

  // Update referrer's total referrals count
  referrer.totalReferrals += 1;
  await referrer.save();

  // Get referral chain and create referral records
  const chain = await getReferralChain(referrer._id);
  const referrals = [];

  // Create level 1 referral
  referrals.push({
    referrer: referrer._id,
    referred: newUserId,
    level: 1,
    rewardCycle: rewardCycleId,
  });

  // Create levels 2-7 referrals
  for (const link of chain) {
    if (link.level <= 6) {
      referrals.push({
        referrer: link.userId,
        referred: newUserId,
        level: link.level + 1,
        rewardCycle: rewardCycleId,
      });
    }
  }

  // Save all referral relationships
  const createdReferrals = await Referral.insertMany(referrals);
  return createdReferrals;
}

/**
 * Activate referral boost for a user
 * @param {string} userId - User ID
 * @returns {Object} Updated user with boost info
 */
async function activateReferralBoost(userId) {
  const user = await User.findById(userId);
  if (!user) {
    return null;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000); // 5 days

  user.activeReferralBoost = {
    isActive: true,
    activatedAt: now,
    expiresAt: expiresAt,
  };

  await user.save();
  return user;
}

/**
 * Check and update referral boost status
 * @param {string} userId - User ID
 * @returns {boolean} Whether boost is active
 */
async function checkReferralBoostStatus(userId) {
  const user = await User.findById(userId);
  if (!user || !user.activeReferralBoost.isActive) {
    return false;
  }

  const now = new Date();
  if (now >= user.activeReferralBoost.expiresAt) {
    user.activeReferralBoost.isActive = false;
    await user.save();
    return false;
  }

  return true;
}

/**
 * Build referral tree addresses array for a user (from direct referrer up to level 7)
 * @param {string} userId - User ID
 * @returns {Promise<string[]>} Array of wallet addresses [level1, level2, ...]
 */
async function buildReferralTreeAddresses(userId) {
  const chain = await getReferralChain(userId);
  const addresses = [];
  for (const link of chain) {
    const u = await User.findById(link.userId).select("walletAddress");
    if (u) addresses.push(u.walletAddress);
  }
  return addresses;
}

/**
 * Store referrer for a user by wallet addresses (frontend: user address + referrer address)
 * Creates user if not exists, sets referredBy, updates referral tree and Referral records.
 * @param {string} userWalletAddress - The user's wallet address (referred user)
 * @param {string} referrerWalletAddress - The referrer's wallet address
 * @param {string} [rewardCycleId] - Optional reward cycle; uses active if not provided
 * @returns {Object} { user, referralTreeAddresses, referrals }
 */
async function storeReferrerByAddress(
  userWalletAddress,
  referrerWalletAddress,
  rewardCycleId,
) {
  const uAddr = userWalletAddress.trim().toLowerCase();
  const rAddr = referrerWalletAddress.trim().toLowerCase();

  if (uAddr === rAddr) {
    return { error: "User and referrer cannot be the same address" };
  }

  let user = await User.findOne({ walletAddress: uAddr });
  let referrer = await User.findOne({ walletAddress: rAddr });

  if (!referrer) {
    let refCode;
    let codeExists = true;
    while (codeExists) {
      refCode = `REF${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
      codeExists = await User.findOne({ referralCode: refCode });
    }
    referrer = await User.create({
      walletAddress: rAddr,
      referralCode: refCode,
    });
  }

  if (user && user.referredBy) {
    return { error: "User already has a referrer attached." };
  }

  let cycleId = rewardCycleId;
  if (!cycleId) {
    const RewardCycle = require("../models/RewardCycle");
    const active = await RewardCycle.findOne({ isActive: true });
    cycleId = active?._id;
  }

  if (!user) {
    let referralCode;
    let exists = true;
    while (exists) {
      referralCode = `REF${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
      exists = await User.findOne({ referralCode });
    }
    user = await User.create({
      walletAddress: uAddr,
      referralCode,
      referredBy: referrer._id,
      referralLevel: 1,
    });
  } else {
    user.referredBy = referrer._id;
    user.referralLevel = 1;
    await user.save();
  }

  referrer.totalReferrals += 1;
  await referrer.save();

  const chain = await getReferralChain(referrer._id);
  const treeAddresses = [referrer.walletAddress];
  for (const link of chain) {
    const u = await User.findById(link.userId).select("walletAddress");
    if (u) treeAddresses.push(u.walletAddress);
  }
  user.referralTreeAddresses = treeAddresses.slice(0, 7);
  await user.save();

  const referrals = [];
  if (cycleId) {
    referrals.push({
      referrer: referrer._id,
      referred: user._id,
      level: 1,
      rewardCycle: cycleId,
    });
    for (const link of chain) {
      if (link.level <= 6) {
        referrals.push({
          referrer: link.userId,
          referred: user._id,
          level: link.level + 1,
          rewardCycle: cycleId,
        });
      }
    }
    const Referral = require("../models/Referral");
    await Referral.insertMany(referrals);
  }

  return {
    user,
    referralTreeAddresses: user.referralTreeAddresses,
    referrals,
  };
}

module.exports = {
  getReferralChain,
  createReferralRelationships,
  activateReferralBoost,
  checkReferralBoostStatus,
  buildReferralTreeAddresses,
  storeReferrerByAddress,
};
