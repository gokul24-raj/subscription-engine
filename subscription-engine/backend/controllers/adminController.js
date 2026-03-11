/**
 * Admin Controller
 * Handles administrative functions: user management, subscriptions, analytics
 */

const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { getUserTier } = require('../middleware/tierMiddleware');

/**
 * Get dashboard statistics
 * GET /api/admin/dashboard
 */
const getDashboardStats = async (req, res) => {
  try {
    // Total users
    const [totalUsers] = await db.query(
      'SELECT COUNT(*) as count FROM users WHERE role = ?',
      ['user']
    );

    // Active subscriptions
    const [activeSubscriptions] = await db.query(
      "SELECT COUNT(*) as count FROM subscriptions WHERE status = 'active'"
    );

    // Total revenue
    const [totalRevenue] = await db.query(
      "SELECT SUM(amount) as total FROM payments WHERE payment_status = 'completed'"
    );

    // Revenue by plan
    const [revenueByPlan] = await db.query(
      `SELECT p.plan_name, SUM(pay.amount) as revenue, COUNT(pay.id) as transactions
       FROM payments pay
       JOIN plans p ON pay.plan_id = p.id
       WHERE pay.payment_status = 'completed'
       GROUP BY p.plan_name`
    );

    // Subscription distribution
    const [subscriptionDistribution] = await db.query(
      `SELECT p.plan_name, COUNT(s.id) as count
       FROM subscriptions s
       JOIN plans p ON s.plan_id = p.id
       WHERE s.status = 'active'
       GROUP BY p.plan_name`
    );

    // Recent signups
    const [recentSignups] = await db.query(
      `SELECT id, name, email, created_at 
       FROM users 
       WHERE role = 'user' 
       ORDER BY created_at DESC LIMIT 5`
    );

    // Content statistics
    const [contentStats] = await db.query(
      `SELECT 
         COUNT(*) as total,
         SUM(CASE WHEN content_type = 'article' THEN 1 ELSE 0 END) as articles,
         SUM(CASE WHEN content_type = 'video' THEN 1 ELSE 0 END) as videos,
         SUM(CASE WHEN content_type = 'download' THEN 1 ELSE 0 END) as downloads
       FROM content`
    );

    // Access statistics
    const [accessStats] = await db.query(
      `SELECT 
         COUNT(*) as total_access,
         SUM(CASE WHEN access_status = 'granted' THEN 1 ELSE 0 END) as granted,
         SUM(CASE WHEN access_status = 'denied' THEN 1 ELSE 0 END) as denied
       FROM access_logs`
    );

    res.json({
      success: true,
      data: {
        total_users: totalUsers[0].count,
        active_subscriptions: activeSubscriptions[0].count,
        total_revenue: totalRevenue[0].total || 0,
        revenue_by_plan: revenueByPlan,
        subscription_distribution: subscriptionDistribution,
        recent_signups: recentSignups,
        content_stats: contentStats[0],
        access_stats: accessStats[0]
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard statistics',
      error: error.message
    });
  }
};

/**
 * Get all users
 * GET /api/admin/users
 */
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
             s.id as subscription_id, s.status as sub_status, s.start_date, s.expiry_date,
             p.plan_name, p.price
      FROM users u
      LEFT JOIN subscriptions s ON u.id = s.user_id AND s.status = 'active'
      LEFT JOIN plans p ON s.plan_id = p.id
      WHERE u.role = 'user'
    `;

    const params = [];

    if (status) {
      query += ' AND u.status = ?';
      params.push(status);
    }

    if (search) {
      query += ' AND (u.name LIKE ? OR u.email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    // Get total count
    const [countResult] = await db.query(
      query.replace('SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,', 'SELECT COUNT(*) as total,'),
      params
    );

    // Get paginated results
    query += ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [users] = await db.query(query, params);

    res.json({
      success: true,
      data: {
        users,
        total: countResult[0].total,
        page: parseInt(page),
        limit: parseInt(limit),
        total_pages: Math.ceil(countResult[0].total / limit)
      }
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users',
      error: error.message
    });
  }
};

/**
 * Get single user details
 * GET /api/admin/users/:id
 */
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const [users] = await db.query(
      'SELECT id, name, email, role, status, created_at FROM users WHERE id = ?',
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get subscription history
    const [subscriptions] = await db.query(
      `SELECT s.*, p.plan_name, p.price 
       FROM subscriptions s 
       JOIN plans p ON s.plan_id = p.id 
       WHERE s.user_id = ? 
       ORDER BY s.created_at DESC`,
      [id]
    );

    // Get payment history
    const [payments] = await db.query(
      `SELECT pay.*, p.plan_name 
       FROM payments pay 
       JOIN plans p ON pay.plan_id = p.id 
       WHERE pay.user_id = ? 
       ORDER BY pay.payment_date DESC`,
      [id]
    );

    // Get access logs
    const [accessLogs] = await db.query(
      `SELECT al.*, c.title, c.content_type 
       FROM access_logs al 
       LEFT JOIN content c ON al.content_id = c.id 
       WHERE al.user_id = ? 
       ORDER BY al.access_time DESC LIMIT 20`,
      [id]
    );

    res.json({
      success: true,
      data: {
        user: users[0],
        subscriptions,
        payments,
        access_logs: accessLogs
      }
    });
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user details',
      error: error.message
    });
  }
};

/**
 * Update user
 * PUT /api/admin/users/:id
 */
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, status } = req.body;

    const updates = [];
    const values = [];

    if (name) {
      updates.push('name = ?');
      values.push(name);
    }
    if (email) {
      updates.push('email = ?');
      values.push(email);
    }
    if (status) {
      if (!['active', 'inactive', 'suspended'].includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid status value'
        });
      }
      updates.push('status = ?');
      values.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    values.push(id);

    await db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    res.json({
      success: true,
      message: 'User updated successfully'
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user',
      error: error.message
    });
  }
};

/**
 * Delete user
 * DELETE /api/admin/users/:id
 */
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if user exists
    const [users] = await db.query('SELECT id, email FROM users WHERE id = ?', [id]);

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Delete user (cascades to subscriptions, payments, access_logs)
    await db.query('DELETE FROM users WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user',
      error: error.message
    });
  }
};

/**
 * Update user subscription plan
 * PUT /api/admin/users/:id/plan
 */
const updateUserPlan = async (req, res) => {
  try {
    const { id } = req.params;
    const { planId } = req.body;

    if (!planId) {
      return res.status(400).json({
        success: false,
        message: 'Plan ID is required'
      });
    }

    // Check if user exists
    const [users] = await db.query('SELECT id, name FROM users WHERE id = ?', [id]);

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if plan exists
    const [plans] = await db.query('SELECT * FROM plans WHERE id = ?', [planId]);

    if (plans.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Plan not found'
      });
    }

    const plan = plans[0];

    // Cancel existing active subscriptions
    await db.query(
      "UPDATE subscriptions SET status = 'cancelled' WHERE user_id = ? AND status = 'active'",
      [id]
    );

    // Create new subscription
    const startDate = new Date();
    const expiryDate = new Date();

    if (plan.billing_cycle === 'monthly') {
      expiryDate.setMonth(expiryDate.getMonth() + 1);
    } else {
      expiryDate.setFullYear(expiryDate.getFullYear() + 1);
    }

    await db.query(
      `INSERT INTO subscriptions (user_id, plan_id, start_date, expiry_date, status) 
       VALUES (?, ?, ?, ?, 'active')`,
      [id, planId, startDate.toISOString().split('T')[0], expiryDate.toISOString().split('T')[0]]
    );

    // Record payment if not free
    if (plan.price > 0) {
      await db.query(
        `INSERT INTO payments (user_id, plan_id, amount, payment_status) 
         VALUES (?, ?, ?, 'completed')`,
        [id, planId, plan.price]
      );
    }

    const userTier = await getUserTier(id);

    res.json({
      success: true,
      message: `User subscription updated to ${plan.plan_name}`,
      data: {
        user: users[0],
        subscription: {
          plan_id: planId,
          plan_name: plan.plan_name,
          price: plan.price,
          start_date: startDate.toISOString().split('T')[0],
          expiry_date: expiryDate.toISOString().split('T')[0],
          status: 'active'
        },
        user_tier: userTier
      }
    });
  } catch (error) {
    console.error('Update user plan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user subscription',
      error: error.message
    });
  }
};

/**
 * Get all subscriptions
 * GET /api/admin/subscriptions
 */
const getAllSubscriptions = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT s.*, u.name, u.email, p.plan_name, p.price
      FROM subscriptions s
      JOIN users u ON s.user_id = u.id
      JOIN plans p ON s.plan_id = p.id
      WHERE 1=1
    `;

    const params = [];

    if (status) {
      query += ' AND s.status = ?';
      params.push(status);
    }

    // Get total count
    const [countResult] = await db.query(
      query.replace('SELECT s.*, u.name, u.email, p.plan_name, p.price', 'SELECT COUNT(*) as total'),
      params
    );

    // Get paginated results
    query += ' ORDER BY s.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [subscriptions] = await db.query(query, params);

    res.json({
      success: true,
      data: {
        subscriptions,
        total: countResult[0].total,
        page: parseInt(page),
        limit: parseInt(limit),
        total_pages: Math.ceil(countResult[0].total / limit)
      }
    });
  } catch (error) {
    console.error('Get all subscriptions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subscriptions',
      error: error.message
    });
  }
};

/**
 * Get all content (admin view)
 * GET /api/admin/content
 */
const getAllContent = async (req, res) => {
  try {
    const [content] = await db.query(
      'SELECT * FROM content ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: content
    });
  } catch (error) {
    console.error('Get all content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch content',
      error: error.message
    });
  }
};

/**
 * Add new content
 * POST /api/admin/content
 */
const addContent = async (req, res) => {
  try {
    const { title, description, content_type, tier_required, content_url, thumbnail_url } = req.body;

    if (!title || !content_type) {
      return res.status(400).json({
        success: false,
        message: 'Title and content type are required'
      });
    }

    const validTypes = ['article', 'video', 'download'];
    const validTiers = ['free', 'basic', 'premium'];

    if (!validTypes.includes(content_type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid content type'
      });
    }

    if (!validTiers.includes(tier_required || 'free')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid tier required'
      });
    }

    const [result] = await db.query(
      `INSERT INTO content (title, description, content_type, tier_required, content_url, thumbnail_url) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [title, description, content_type, tier_required || 'free', content_url, thumbnail_url]
    );

    res.status(201).json({
      success: true,
      message: 'Content added successfully',
      data: {
        id: result.insertId,
        title,
        description,
        content_type,
        tier_required: tier_required || 'free'
      }
    });
  } catch (error) {
    console.error('Add content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add content',
      error: error.message
    });
  }
};

/**
 * Update content
 * PUT /api/admin/content/:id
 */
const updateContent = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, content_type, tier_required, content_url, thumbnail_url } = req.body;

    const updates = [];
    const values = [];

    if (title) {
      updates.push('title = ?');
      values.push(title);
    }
    if (description) {
      updates.push('description = ?');
      values.push(description);
    }
    if (content_type) {
      updates.push('content_type = ?');
      values.push(content_type);
    }
    if (tier_required) {
      updates.push('tier_required = ?');
      values.push(tier_required);
    }
    if (content_url !== undefined) {
      updates.push('content_url = ?');
      values.push(content_url);
    }
    if (thumbnail_url !== undefined) {
      updates.push('thumbnail_url = ?');
      values.push(thumbnail_url);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    values.push(id);

    await db.query(
      `UPDATE content SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    res.json({
      success: true,
      message: 'Content updated successfully'
    });
  } catch (error) {
    console.error('Update content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update content',
      error: error.message
    });
  }
};

/**
 * Delete content
 * DELETE /api/admin/content/:id
 */
const deleteContent = async (req, res) => {
  try {
    const { id } = req.params;

    await db.query('DELETE FROM content WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'Content deleted successfully'
    });
  } catch (error) {
    console.error('Delete content error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete content',
      error: error.message
    });
  }
};

/**
 * Get analytics data
 * GET /api/admin/analytics
 */
const getAnalytics = async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(period));

    // User growth
    const [userGrowth] = await db.query(
      `SELECT DATE(created_at) as date, COUNT(*) as count 
       FROM users 
       WHERE created_at >= ? 
       GROUP BY DATE(created_at) 
       ORDER BY date`,
      [daysAgo.toISOString().split('T')[0]]
    );

    // Subscription growth
    const [subscriptionGrowth] = await db.query(
      `SELECT DATE(created_at) as date, COUNT(*) as count 
       FROM subscriptions 
       WHERE created_at >= ? AND status = 'active'
       GROUP BY DATE(created_at) 
       ORDER BY date`,
      [daysAgo.toISOString().split('T')[0]]
    );

    // Revenue over time
    const [revenueOverTime] = await db.query(
      `SELECT DATE(payment_date) as date, SUM(amount) as revenue 
       FROM payments 
       WHERE payment_date >= ? AND payment_status = 'completed'
       GROUP BY DATE(payment_date) 
       ORDER BY date`,
      [daysAgo.toISOString().split('T')[0]]
    );

    // Top accessed content
    const [topContent] = await db.query(
      `SELECT c.id, c.title, c.content_type, COUNT(al.id) as access_count
       FROM content c
       LEFT JOIN access_logs al ON c.id = al.content_id
       GROUP BY c.id
       ORDER BY access_count DESC
       LIMIT 10`
    );

    // Access denied statistics
    const [accessDenied] = await db.query(
      `SELECT c.id, c.title, c.tier_required, COUNT(al.id) as denied_count
       FROM content c
       JOIN access_logs al ON c.id = al.content_id AND al.access_status = 'denied'
       WHERE al.access_time >= ?
       GROUP BY c.id
       ORDER BY denied_count DESC
       LIMIT 10`,
      [daysAgo.toISOString().split('T')[0]]
    );

    res.json({
      success: true,
      data: {
        period_days: parseInt(period),
        user_growth: userGrowth,
        subscription_growth: subscriptionGrowth,
        revenue_over_time: revenueOverTime,
        top_content: topContent,
        access_denied: accessDenied
      }
    });
  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch analytics',
      error: error.message
    });
  }
};

/**
 * Create admin user (for initial setup)
 * POST /api/admin/create-admin
 */
const createAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required'
      });
    }

    // Check if email exists
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists'
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create admin user
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role, status) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashedPassword, 'admin', 'active']
    );

    res.status(201).json({
      success: true,
      message: 'Admin user created successfully',
      data: {
        id: result.insertId,
        name,
        email,
        role: 'admin'
      }
    });
  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create admin user',
      error: error.message
    });
  }
};

module.exports = {
  getDashboardStats,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  updateUserPlan,
  getAllSubscriptions,
  getAllContent,
  addContent,
  updateContent,
  deleteContent,
  getAnalytics,
  createAdmin
};

