const express = require('express');
const { body, param } = require('express-validator');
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

// Reusable validation rules for creating a lead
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

// Validation rules for updating a lead (fields are optional, validated when sent)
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
  .get(getAllLeads);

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