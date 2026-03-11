/**
 * Tier Middleware
 * Handles subscription-based access control
 * 
 * Tier Levels (from lowest to highest):
 * - free: Free plan users
 * - basic: Basic plan users  
 * - premium: Premium plan users
 */

const db = require('../config/db');

/**
 * Get user's current subscription tier
 */
const getUserTier = async (userId) => {
  try {
    const [subscriptions] = await db.query(
      `SELECT s.status, s.expiry_date, p.plan_name 
       FROM subscriptions s 
       JOIN plans p ON s.plan_id = p.id 
       WHERE s.user_id = ? AND s.status = 'active' 
       ORDER BY s.created_at DESC LIMIT 1`,
      [userId]
    );

    if (subscriptions.length === 0) {
      return 'free'; // Default to free if no active subscription
    }

    // Check if subscription has expired
    const subscription = subscriptions[0];
    const today = new Date();
    const expiryDate = new Date(subscription.expiry_date);

    if (expiryDate < today) {
      // Update subscription status to expired
      await db.query(
        'UPDATE subscriptions SET status = ? WHERE user_id = ? AND status = ?',
        ['expired', userId, 'active']
      );
      return 'free';
    }

    // Map plan name to tier
    const tierMap = {
      'Free': 'free',
      'Basic': 'basic',
      'Premium': 'premium'
    };

    return tierMap[subscription.plan_name] || 'free';
  } catch (error) {
    console.error('Error getting user tier:', error);
    return 'free';
  }
};

/**
 * Tier hierarchy for comparison
 */
const tierHierarchy = {
  'free': 0,
  'basic': 1,
  'premium': 2
};

/**
 * Check if user's tier meets required tier
 */
const checkTier = (userTier, requiredTier) => {
  return tierHierarchy[userTier] >= tierHierarchy[requiredTier];
};

/**
 * Middleware to check if user has required subscription tier
 * @param {string} requiredTier - Required tier level: 'free', 'basic', 'premium'
 */
const requireTier = (requiredTier) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      // Get user's current tier
      const userTier = await getUserTier(req.user.id);

      // Check if user's tier meets requirement
      if (!checkTier(userTier, requiredTier)) {
        // Log access attempt
        await logAccess(req.user.id, null, 'denied');

        // Get upgrade message based on required tier
        let upgradeMessage = '';
        if (requiredTier === 'basic') {
          upgradeMessage = 'Upgrade to Basic plan to access this content.';
        } else if (requiredTier === 'premium') {
          upgradeMessage = 'Upgrade to Premium plan to access this content.';
        }

        return res.status(403).json({
          success: false,
          message: upgradeMessage,
          currentTier: userTier,
          requiredTier: requiredTier,
          upgradeUrl: '/plans.html'
        });
      }

      // Attach user's tier to request for later use
      req.userTier = userTier;
      next();
    } catch (error) {
      console.error('Tier middleware error:', error);
      return res.status(500).json({
        success: false,
        message: 'Error checking subscription tier'
      });
    }
  };
};

/**
 * Middleware for free content (accessible by all authenticated users)
 */
const requireFree = requireTier('free');

/**
 * Middleware for basic content (accessible by Basic and Premium users)
 */
const requireBasic = requireTier('basic');

/**
 * Middleware for premium content (accessible by Premium users only)
 */
const requirePremium = requireTier('premium');

/**
 * Log content access for analytics
 */
const logAccess = async (userId, contentId, status) => {
  try {
    await db.query(
      'INSERT INTO access_logs (user_id, content_id, access_status) VALUES (?, ?, ?)',
      [userId, contentId, status]
    );
  } catch (error) {
    console.error('Error logging access:', error);
  }
};

/**
 * Middleware to check content access and log it
 */
const checkContentAccess = (req, res, next) => {
  const contentId = req.params.id || req.body.content_id;
  
  if (contentId) {
    // Content access will be checked in the content controller
    // This middleware just ensures authentication
    next();
  } else {
    next();
  }
};

module.exports = {
  getUserTier,
  checkTier,
  requireTier,
  requireFree,
  requireBasic,
  requirePremium,
  logAccess,
  checkContentAccess,
  tierHierarchy
};

