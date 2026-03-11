/**
 * Content Routes
 * Handles content access based on subscription tier
 */

const express = require('express');
const router = express.Router();
const contentController = require('../controllers/contentController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');
const { requireTier } = require('../middleware/tierMiddleware');

// All content routes require authentication
router.use(authenticateToken);

// Get all content (filtered by user's tier)
router.get('/content', requireTier('free'), contentController.getAllContent);

// Get content by type (articles, videos, downloads)
router.get('/content/type/:type', requireTier('free'), contentController.getContentByType);

// Get single content item
router.get('/content/:id', requireTier('free'), contentController.getContentById);

// Search content
router.get('/content/search', requireTier('free'), contentController.searchContent);

// Get content statistics (protected)
router.get('/content/stats', requireTier('free'), contentController.getContentStats);

module.exports = router;

