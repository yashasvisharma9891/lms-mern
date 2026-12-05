const express = require('express');
const { body, param } = require('express-validator');
const {
  addInteraction,
  getLeadInteractions,
} = require('../controllers/interactionController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const { INTERACTION_METHODS, LEAD_STATUSES } = require('../utils/constants');

const router = express.Router();

// Protect all interaction routes — operator must be logged in
router.use(protect);

// NOTE: Intentionally NO PUT, PATCH, or DELETE routes here.
// Lead interaction history is strictly append-only and never overwritten.

const addInteractionValidation = [
  param('leadId').isMongoId().withMessage('Invalid lead ID format'),

  body('interactionDate')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Interaction date must be a valid date'),

  body('method')
    .notEmpty()
    .withMessage('Communication method is required')
    .isIn(INTERACTION_METHODS)
    .withMessage(`Method must be one of: ${INTERACTION_METHODS.join(', ')}`),

  body('summary')
    .trim()
    .notEmpty()
    .withMessage('Discussion summary is required')
    .isLength({ min: 2, max: 1000 })
    .withMessage('Discussion summary must be between 2 and 1000 characters'),

  body('response')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Lead response cannot exceed 500 characters'),

  body('statusAfter')
    .notEmpty()
    .withMessage('Updated lead status is required')
    .isIn(LEAD_STATUSES)
    .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),

  body('nextFollowUpDate')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Next follow-up date must be a valid date (YYYY-MM-DD)'),
];

// POST /api/interactions/:leadId -> Append a new interaction & update lead
// GET  /api/interactions/:leadId -> Fetch complete history for a lead
router
  .route('/:leadId')
  .post(addInteractionValidation, validateRequest, addInteraction)
  .get(
    [param('leadId').isMongoId().withMessage('Invalid lead ID format')],
    validateRequest,
    getLeadInteractions
  );

module.exports = router;