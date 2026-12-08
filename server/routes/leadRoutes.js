const express = require('express');
const { body, param, query } = require('express-validator');
const {
  createLead,
  getAllLeads,
  getLeadById,
  updateLead,
  updateLeadStatus,
  deleteLead,
} = require('../controllers/leadController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const { isValidIndianMobile } = require('../utils/mobileHelper');
const { LEAD_STATUSES, LEAD_SOURCES } = require('../utils/constants');

const router = express.Router();

// Protect ALL routes in this file — only the authenticated operator can access leads
router.use(protect);

// Helper validator for strict YYYY-MM-DD query dates
const isValidDateQuery = (field) =>
  query(field)
    .optional({ values: 'falsy' })
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage(`${field} must be in YYYY-MM-DD format`)
    .isISO8601()
    .withMessage(`${field} must be a valid calendar date`);

// Query parameter validation for GET /api/leads (Search, Filters, Pagination)
const getLeadsValidation = [
  query('search')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Search query cannot exceed 100 characters'),

  query('name')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Name filter cannot exceed 100 characters'),

  query('mobile')
    .optional()
    .isLength({ max: 20 })
    .withMessage('Mobile filter cannot exceed 20 characters'),

  query('course')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Course filter cannot exceed 100 characters'),

  query('source')
    .optional({ values: 'falsy' })
    .isIn(LEAD_SOURCES)
    .withMessage(`Lead source filter must be one of: ${LEAD_SOURCES.join(', ')}`),

  query('status')
    .optional({ values: 'falsy' })
    .isIn(LEAD_STATUSES)
    .withMessage(`Status filter must be one of: ${LEAD_STATUSES.join(', ')}`),

  isValidDateQuery('dateAdded'),
  isValidDateQuery('dateAddedFrom'),
  isValidDateQuery('dateAddedTo'),
  isValidDateQuery('followUpDate'),
  isValidDateQuery('followUpFrom'),
  isValidDateQuery('followUpTo'),

  query('sortBy')
    .optional({ values: 'falsy' })
    .isIn(['createdAt', 'nextFollowUpDate', 'fullName', 'leadId', 'status'])
    .withMessage('Invalid sortBy field'),

  query('sortOrder')
    .optional({ values: 'falsy' })
    .isIn(['asc', 'desc'])
    .withMessage('sortOrder must be either asc or desc'),

  query('page')
    .optional({ values: 'falsy' })
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
];

// Validation rules for creating a lead
const createLeadValidation = [
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),

  body('mobile')
    .notEmpty()
    .withMessage('Mobile number is required')
    .custom((value) => {
      if (!isValidIndianMobile(value)) {
        throw new Error(
          'Please enter a valid 10-digit Indian mobile number starting with 6-9'
        );
      }
      return true;
    }),

  body('email')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address'),

  body('course')
    .trim()
    .notEmpty()
    .withMessage('Course or service is required')
    .isLength({ max: 100 })
    .withMessage('Course or service cannot exceed 100 characters'),

  body('source')
    .optional()
    .isIn(LEAD_SOURCES)
    .withMessage(`Lead source must be one of: ${LEAD_SOURCES.join(', ')}`),

  body('status')
    .optional()
    .isIn(LEAD_STATUSES)
    .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),

  body('nextFollowUpDate')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Next follow-up date must be a valid date (YYYY-MM-DD)'),

  body('remarks')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Remarks cannot exceed 1000 characters'),
];

// Validation rules for updating a lead
const updateLeadValidation = [
  param('id').isMongoId().withMessage('Invalid lead ID format'),

  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),

  body('mobile')
    .optional()
    .custom((value) => {
      if (!isValidIndianMobile(value)) {
        throw new Error(
          'Please enter a valid 10-digit Indian mobile number starting with 6-9'
        );
      }
      return true;
    }),

  body('email')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address'),

  body('course')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Course or service cannot be empty')
    .isLength({ max: 100 })
    .withMessage('Course or service cannot exceed 100 characters'),

  body('source')
    .optional()
    .isIn(LEAD_SOURCES)
    .withMessage(`Lead source must be one of: ${LEAD_SOURCES.join(', ')}`),

  body('status')
    .optional()
    .isIn(LEAD_STATUSES)
    .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),

  body('nextFollowUpDate')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Next follow-up date must be a valid date (YYYY-MM-DD)'),

  body('remarks')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Remarks cannot exceed 1000 characters'),
];

// Routes
router
  .route('/')
  .post(createLeadValidation, validateRequest, createLead)
  .get(getLeadsValidation, validateRequest, getAllLeads);

router
  .route('/:id')
  .get(
    [param('id').isMongoId().withMessage('Invalid lead ID format')],
    validateRequest,
    getLeadById
  )
  .put(updateLeadValidation, validateRequest, updateLead)
  .delete(
    [param('id').isMongoId().withMessage('Invalid lead ID format')],
    validateRequest,
    deleteLead
  );

router.patch(
  '/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid lead ID format'),
    body('status')
      .notEmpty()
      .withMessage('Status is required')
      .isIn(LEAD_STATUSES)
      .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),
    body('nextFollowUpDate')
      .optional({ values: 'falsy' })
      .isISO8601()
      .withMessage('Next follow-up date must be a valid date (YYYY-MM-DD)'),
  ],
  validateRequest,
  updateLeadStatus
);

module.exports = router;