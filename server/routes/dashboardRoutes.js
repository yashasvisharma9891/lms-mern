const express = require('express');
const { getDashboardSummary } = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Protect all dashboard endpoints — operator must be logged in
router.use(protect);

// GET /api/dashboard
router.get('/', getDashboardSummary);

module.exports = router;