/**
 * Subscription Controller
 * Handles subscription plans, subscribing, upgrading, cancelling, and expiry checks
 */

const db = require('../config/db');
const { getUserTier } = require('../middleware/tierMiddleware');

/**
 * Get all available plans
 * GET /api/plans
 */
const getAllPlans = async (req, res) => {
    try {
        const [plans] = await db.query('SELECT * FROM plans ORDER BY price ASC');

        res.json({
            success: true,
            data: plans
        });
    } catch (error) {
        console.error('Get all plans error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch plans',
            error: error.message
        });
    }
};

/**
 * Get current user's active subscription
 * GET /api/subscription
 */
const getMySubscription = async (req, res) => {
    try {
        const userId = req.user.id;

        const [subscriptions] = await db.query(
            `SELECT s.*, p.plan_name, p.price, p.features, p.billing_cycle
       FROM subscriptions s
       JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = ? AND s.status = 'active'
       ORDER BY s.created_at DESC LIMIT 1`,
            [userId]
        );

        if (subscriptions.length === 0) {
            return res.json({
                success: true,
                data: null,
                message: 'No active subscription found'
            });
        }

        const subscription = subscriptions[0];
        const userTier = await getUserTier(userId);

        res.json({
            success: true,
            data: {
                ...subscription,
                user_tier: userTier
            }
        });
    } catch (error) {
        console.error('Get my subscription error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch subscription',
            error: error.message
        });
    }
};

/**
 * Subscribe to a plan
 * POST /api/subscribe
 */
const subscribe = async (req, res) => {
    try {
        const userId = req.user.id;
        const { planId } = req.body;

        if (!planId) {
            return res.status(400).json({
                success: false,
                message: 'Plan ID is required'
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

        // Check if user already has an active subscription to this plan
        const [existingSubs] = await db.query(
            `SELECT id FROM subscriptions WHERE user_id = ? AND plan_id = ? AND status = 'active'`,
            [userId, planId]
        );

        if (existingSubs.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'You are already subscribed to this plan'
            });
        }

        // Cancel any existing active subscriptions
        await db.query(
            "UPDATE subscriptions SET status = 'cancelled' WHERE user_id = ? AND status = 'active'",
            [userId]
        );

        // Create new subscription
        const startDate = new Date();
        const expiryDate = new Date();

        if (plan.billing_cycle === 'monthly') {
            expiryDate.setMonth(expiryDate.getMonth() + 1);
        } else {
            expiryDate.setFullYear(expiryDate.getFullYear() + 1);
        }

        const [result] = await db.query(
            `INSERT INTO subscriptions (user_id, plan_id, start_date, expiry_date, status)
       VALUES (?, ?, ?, ?, 'active')`,
            [userId, planId, startDate.toISOString().split('T')[0], expiryDate.toISOString().split('T')[0]]
        );

        // Record payment if not free
        if (plan.price > 0) {
            await db.query(
                `INSERT INTO payments (user_id, plan_id, amount, payment_status)
         VALUES (?, ?, ?, 'completed')`,
                [userId, planId, plan.price]
            );
        }

        const userTier = await getUserTier(userId);

        res.status(201).json({
            success: true,
            message: `Successfully subscribed to ${plan.plan_name} plan`,
            data: {
                subscription_id: result.insertId,
                plan_name: plan.plan_name,
                price: plan.price,
                start_date: startDate.toISOString().split('T')[0],
                expiry_date: expiryDate.toISOString().split('T')[0],
                status: 'active',
                user_tier: userTier
            }
        });
    } catch (error) {
        console.error('Subscribe error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to subscribe',
            error: error.message
        });
    }
};

/**
 * Upgrade or downgrade subscription
 * PUT /api/subscription/upgrade
 */
const upgradeSubscription = async (req, res) => {
    try {
        const userId = req.user.id;
        const { planId } = req.body;

        if (!planId) {
            return res.status(400).json({
                success: false,
                message: 'Plan ID is required'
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
            [userId]
        );

        // Create new subscription
        const startDate = new Date();
        const expiryDate = new Date();

        if (plan.billing_cycle === 'monthly') {
            expiryDate.setMonth(expiryDate.getMonth() + 1);
        } else {
            expiryDate.setFullYear(expiryDate.getFullYear() + 1);
        }

        const [result] = await db.query(
            `INSERT INTO subscriptions (user_id, plan_id, start_date, expiry_date, status)
       VALUES (?, ?, ?, ?, 'active')`,
            [userId, planId, startDate.toISOString().split('T')[0], expiryDate.toISOString().split('T')[0]]
        );

        // Record payment if not free
        if (plan.price > 0) {
            await db.query(
                `INSERT INTO payments (user_id, plan_id, amount, payment_status)
         VALUES (?, ?, ?, 'completed')`,
                [userId, planId, plan.price]
            );
        }

        const userTier = await getUserTier(userId);

        res.json({
            success: true,
            message: `Subscription updated to ${plan.plan_name} plan`,
            data: {
                subscription_id: result.insertId,
                plan_name: plan.plan_name,
                price: plan.price,
                start_date: startDate.toISOString().split('T')[0],
                expiry_date: expiryDate.toISOString().split('T')[0],
                status: 'active',
                user_tier: userTier
            }
        });
    } catch (error) {
        console.error('Upgrade subscription error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upgrade subscription',
            error: error.message
        });
    }
};

/**
 * Cancel subscription
 * PUT /api/subscription/cancel
 */
const cancelSubscription = async (req, res) => {
    try {
        const userId = req.user.id;

        // Check if user has an active subscription
        const [subscriptions] = await db.query(
            `SELECT s.*, p.plan_name FROM subscriptions s
       JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = ? AND s.status = 'active'
       ORDER BY s.created_at DESC LIMIT 1`,
            [userId]
        );

        if (subscriptions.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No active subscription to cancel'
            });
        }

        const subscription = subscriptions[0];

        // Don't allow cancelling free plan
        if (subscription.plan_name === 'Free') {
            return res.status(400).json({
                success: false,
                message: 'Cannot cancel the free plan'
            });
        }

        // Cancel subscription
        await db.query(
            "UPDATE subscriptions SET status = 'cancelled' WHERE id = ?",
            [subscription.id]
        );

        // Re-assign to free plan
        const [freePlans] = await db.query("SELECT id FROM plans WHERE plan_name = 'Free'");

        if (freePlans.length > 0) {
            const today = new Date();
            const farFuture = new Date();
            farFuture.setFullYear(farFuture.getFullYear() + 100);

            await db.query(
                `INSERT INTO subscriptions (user_id, plan_id, start_date, expiry_date, status)
         VALUES (?, ?, ?, ?, 'active')`,
                [userId, freePlans[0].id, today.toISOString().split('T')[0], farFuture.toISOString().split('T')[0]]
            );
        }

        res.json({
            success: true,
            message: `${subscription.plan_name} subscription cancelled. You have been moved to the Free plan.`
        });
    } catch (error) {
        console.error('Cancel subscription error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to cancel subscription',
            error: error.message
        });
    }
};

/**
 * Check subscription expiry
 * GET /api/subscription/expiry-check
 */
const checkExpiry = async (req, res) => {
    try {
        const userId = req.user.id;

        const [subscriptions] = await db.query(
            `SELECT s.*, p.plan_name, p.price FROM subscriptions s
       JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = ? AND s.status = 'active'
       ORDER BY s.created_at DESC LIMIT 1`,
            [userId]
        );

        if (subscriptions.length === 0) {
            return res.json({
                success: true,
                data: {
                    has_subscription: false,
                    message: 'No active subscription'
                }
            });
        }

        const subscription = subscriptions[0];
        const today = new Date();
        const expiryDate = new Date(subscription.expiry_date);
        const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));

        let status = 'active';
        let warning = null;

        if (daysRemaining <= 0) {
            status = 'expired';
            // Auto-expire the subscription
            await db.query(
                "UPDATE subscriptions SET status = 'expired' WHERE id = ?",
                [subscription.id]
            );
        } else if (daysRemaining <= 7) {
            warning = `Your subscription expires in ${daysRemaining} day(s). Consider renewing.`;
        }

        res.json({
            success: true,
            data: {
                has_subscription: true,
                plan_name: subscription.plan_name,
                expiry_date: subscription.expiry_date,
                days_remaining: daysRemaining,
                status,
                warning
            }
        });
    } catch (error) {
        console.error('Check expiry error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to check subscription expiry',
            error: error.message
        });
    }
};

module.exports = {
    getAllPlans,
    getMySubscription,
    subscribe,
    upgradeSubscription,
    cancelSubscription,
    checkExpiry
};
