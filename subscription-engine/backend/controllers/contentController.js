/**
 * Content Controller
 * Handles content management and tier-based access
 */

const db = require('../config/db');
const { getUserTier, checkTier, tierHierarchy, logAccess } = require('../middleware/tierMiddleware');

/**
 * Get all content (filtered by user's tier)
 * GET /api/content
 */
const getAllContent = async (req, res) => {
  try {
    const userTier = await getUserTier(req.user.id);

    // Get content that user's tier can access
    const [content] = await db.query(
      `SELECT * FROM content ORDER BY created_at DESC`
    );

    // Filter content based on user's tier
    const accessibleContent = content.filter(item => 
      checkTier(userTier, item.tier_required)
    ).map(item => ({
      ...item,
      accessible: true
    }));

    // Add restricted content with accessible: false
    const allContent = content.map(item => {
      const isAccessible = checkTier(userTier, item.tier_required);
      return {
        ...item,
        accessible: isAccessible
      };
    });

    res.json({
      success: true,
      data: {
        user_tier: userTier,
        all_content: allContent,
        accessible_content: accessibleContent,
        total: allContent.length,
        accessible_count: accessibleContent.length
      }
    });
  } catch (error) {
    console.error('Get content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch content',
      error: error.message
    });
  }
};

/**
 * Get content by type (articles, videos, downloads)
 * GET /api/content/type/:type
 */
const getContentByType = async (req, res) => {
  try {
    const { type } = req.params;
    const userTier = await getUserTier(req.user.id);

    const validTypes = ['article', 'video', 'download'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid content type'
      });
    }

    const [content] = await db.query(
      'SELECT * FROM content WHERE content_type = ? ORDER BY created_at DESC',
      [type]
    );

    const allContent = content.map(item => ({
      ...item,
      accessible: checkTier(userTier, item.tier_required)
    }));

    res.json({
      success: true,
      data: {
        user_tier: userTier,
        content_type: type,
        content: allContent
      }
    });
  } catch (error) {
    console.error('Get content by type error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch content',
      error: error.message
    });
  }
};

/**
 * Get single content item
 * GET /api/content/:id
 */
const getContentById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userTier = await getUserTier(userId);

    const [content] = await db.query(
      'SELECT * FROM content WHERE id = ?',
      [id]
    );

    if (content.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Content not found'
      });
    }

    const item = content[0];

    // Check if user can access this content
    const hasAccess = checkTier(userTier, item.tier_required);

    if (hasAccess) {
      // Log successful access
      await logAccess(userId, id, 'granted');

      return res.json({
        success: true,
        data: {
          ...item,
          accessible: true
        }
      });
    } else {
      // Log denied access
      await logAccess(userId, id, 'denied');

      // Determine upgrade message
      let upgradeMessage = '';
      if (item.tier_required === 'basic') {
        upgradeMessage = 'Upgrade to Basic plan to access this content.';
      } else if (item.tier_required === 'premium') {
        upgradeMessage = 'Upgrade to Premium plan to access this content.';
      }

      return res.status(403).json({
        success: false,
        message: upgradeMessage,
        data: {
          ...item,
          accessible: false,
          content_url: null // Don't expose content URL
        }
      });
    }
  } catch (error) {
    console.error('Get content by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch content',
      error: error.message
    });
  }
};

/**
 * Search content
 * GET /api/content/search?q=query
 */
const searchContent = async (req, res) => {
  try {
    const { q } = req.query;
    const userTier = await getUserTier(req.user.id);

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    const [content] = await db.query(
      `SELECT * FROM content 
       WHERE title LIKE ? OR description LIKE ? 
       ORDER BY created_at DESC`,
      [`%${q}%`, `%${q}%`]
    );

    const allContent = content.map(item => ({
      ...item,
      accessible: checkTier(userTier, item.tier_required)
    }));

    res.json({
      success: true,
      data: {
        user_tier: userTier,
        query: q,
        results: allContent,
        count: allContent.length
      }
    });
  } catch (error) {
    console.error('Search content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search content',
      error: error.message
    });
  }
};

/**
 * Get content statistics for user
 * GET /api/content/stats
 */
const getContentStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const userTier = await getUserTier(userId);

    // Get total content count
    const [totalContent] = await db.query('SELECT COUNT(*) as count FROM content');
    
    // Get content by type
    const [contentByType] = await db.query(
      `SELECT content_type, COUNT(*) as count 
       FROM content GROUP BY content_type`
    );

    // Get content by tier
    const [contentByTier] = await db.query(
      `SELECT tier_required, COUNT(*) as count 
       FROM content GROUP BY tier_required`
    );

    // Get user's access history
    const [accessHistory] = await db.query(
      `SELECT al.*, c.title, c.content_type 
       FROM access_logs al 
       JOIN content c ON al.content_id = c.id 
       WHERE al.user_id = ? 
       ORDER BY al.access_time DESC LIMIT 10`,
      [userId]
    );

    res.json({
      success: true,
      data: {
        user_tier: userTier,
        total_content: totalContent[0].count,
        content_by_type: contentByType,
        content_by_tier: contentByTier,
        recent_access: accessHistory
      }
    });
  } catch (error) {
    console.error('Get content stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch content statistics',
      error: error.message
    });
  }
};

module.exports = {
  getAllContent,
  getContentByType,
  getContentById,
  searchContent,
  getContentStats
};

