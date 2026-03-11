/**
 * Subscription Routes
 * Handles subscription plans and management
 */

const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const subscriptionController = require('../controllers/subscriptionController');
const { authenticateToken } = require('../middleware/authMiddleware');

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }
  next();
};

// Get all available plans (public)
router.get('/plans', subscriptionController.getAllPlans);

// Get user's current subscription (protected)
router.get('/subscription', authenticateToken, subscriptionController.getMySubscription);

// Subscribe to a plan (protected)
router.post(
  '/subscribe',
  authenticateToken,
  [
    body('planId').isInt().withMessage('Valid plan ID is required')
  ],
  validate,
  subscriptionController.subscribe
);

// Upgrade/Downgrade subscription (protected)
router.put(
  '/subscription/upgrade',
  authenticateToken,
  [
    body('planId').isInt().withMessage('Valid plan ID is required')
  ],
  validate,
  subscriptionController.upgradeSubscription
);

// Cancel subscription (protected)
router.put('/subscription/cancel', authenticateToken, subscriptionController.cancelSubscription);

// Check subscription expiry (protected)
router.get('/subscription/expiry-check', authenticateToken, subscriptionController.checkExpiry);

module.exports = router;

