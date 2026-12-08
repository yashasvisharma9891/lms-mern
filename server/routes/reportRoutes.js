const express = require('express');
const { query } = require('express-validator');
const {
  getAnalyticsReport,
  exportLeadsCSV,
  exportLeadsExcel,
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const { LEAD_STATUSES, LEAD_SOURCES } = require('../utils/constants');

const router = express.Router();

// Protect all report & export endpoints
router.use(protect);

// Shared query validation for reports, CSV export, and Excel export
const reportQueryValidation = [
  query('period')
    .optional({ values: 'falsy' })
    .isIn(['daily', 'weekly', 'monthly', 'all'])
    .withMessage('Period must be one of: daily, weekly, monthly, all'),

  query('from')
    .optional({ values: 'falsy' })
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('from date must be in YYYY-MM-DD format')
    .isISO8601()
    .withMessage('from must be a valid calendar date'),

  query('to')
    .optional({ values: 'falsy' })
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('to date must be in YYYY-MM-DD format')
    .isISO8601()
    .withMessage('to must be a valid calendar date'),

  query('status')
    .optional({ values: 'falsy' })
    .isIn(LEAD_STATUSES)
    .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),

  query('source')
    .optional({ values: 'falsy' })
    .isIn(LEAD_SOURCES)
    .withMessage(`Source must be one of: ${LEAD_SOURCES.join(', ')}`),

  query('course')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Course filter cannot exceed 100 characters'),
];

// GET /api/reports               -> Analytics JSON
router.get('/', reportQueryValidation, validateRequest, getAnalyticsReport);

// GET /api/reports/export/csv    -> Download CSV file
router.get('/export/csv', reportQueryValidation, validateRequest, exportLeadsCSV);

// GET /api/reports/export/excel  -> Download Excel (.xlsx) workbook
router.get(
  '/export/excel',
  reportQueryValidation,
  validateRequest,
  exportLeadsExcel
);

module.exports = router;