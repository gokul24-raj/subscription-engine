/**
 * User Routes
 * Handles user dashboard and profile-related endpoints
 */

const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const { getUserTier } = require('../middleware/tierMiddleware');
const db = require('../config/db');

// Get user dashboard data
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userTier = await getUserTier(userId);

    // Get subscription info
    const [subscriptions] = await db.query(
      `SELECT s.*, p.plan_name, p.price, p.features 
       FROM subscriptions s 
       JOIN plans p ON s.plan_id = p.id 
       WHERE s.user_id = ? AND s.status = 'active' 
       ORDER BY s.created_at DESC LIMIT 1`,
      [userId]
    );

    // Get recent content accessed
    const [recentAccess] = await db.query(
      `SELECT al.access_time, c.title, c.content_type, c.tier_required
       FROM access_logs al
       JOIN content c ON al.content_id = c.id
       WHERE al.user_id = ? AND al.access_status = 'granted'
       ORDER BY al.access_time DESC LIMIT 5`,
      [userId]
    );

    // Get accessible content count
    const [contentCount] = await db.query('SELECT COUNT(*) as total FROM content');

    // Get accessible content by tier
    let accessibleCount = 0;
    const tierLevels = {
      'free': 0,
      'basic': 1,
      'premium': 2
    };
    
    const userLevel = tierLevels[userTier];
    const [allContent] = await db.query('SELECT tier_required FROM content');
    
    allContent.forEach(item => {
      if (tierLevels[item.tier_required] <= userLevel) {
        accessibleCount++;
      }
    });

    res.json({
      success: true,
      data: {
        user: req.user,
        subscription: subscriptions.length > 0 ? subscriptions[0] : null,
        user_tier: userTier,
        recent_access: recentAccess,
        content_stats: {
          total: contentCount[0].total,
          accessible: accessibleCount
        }
      }
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard data',
      error: error.message
    });
  }
});

module.exports = router;

