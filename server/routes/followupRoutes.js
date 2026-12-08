const express = require('express');
const { body, param } = require('express-validator');
const {
  getAllFollowUps,
  getTodayFollowUps,
  getOverdueFollowUps,
  getUpcomingFollowUps,
  rescheduleFollowUp,
  completeFollowUp,
} = require('../controllers/followupController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const { INTERACTION_METHODS, LEAD_STATUSES } = require('../utils/constants');

const router = express.Router();

// Protect all follow-up endpoints
router.use(protect);

// GET /api/followups -> Grouped overview (overdue, today, upcoming + counts)
router.get('/', getAllFollowUps);

// Specific bucket endpoints
router.get('/today', getTodayFollowUps);
router.get('/overdue', getOverdueFollowUps);
router.get('/upcoming', getUpcomingFollowUps);

// PATCH /api/followups/:leadId/reschedule -> Update/set nextFollowUpDate
router.patch(
  '/:leadId/reschedule',
  [
    param('leadId').isMongoId().withMessage('Invalid lead ID format'),
    body('nextFollowUpDate')
      .notEmpty()
      .withMessage('Next follow-up date is required')
      .isISO8601()
      .withMessage('Next follow-up date must be a valid date (YYYY-MM-DD)'),
    body('status')
      .optional()
      .isIn(LEAD_STATUSES)
      .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),
    body('remarks')
      .optional()
      .isLength({ max: 1000 })
      .withMessage('Remarks cannot exceed 1000 characters'),
  ],
  validateRequest,
  rescheduleFollowUp
);

// POST /api/followups/:leadId/complete -> Complete follow-up + log interaction
router.post(
  '/:leadId/complete',
  [
    param('leadId').isMongoId().withMessage('Invalid lead ID format'),
    body('method')
      .optional()
      .isIn(INTERACTION_METHODS)
      .withMessage(`Method must be one of: ${INTERACTION_METHODS.join(', ')}`),
    body('summary')
      .trim()
      .notEmpty()
      .withMessage('Discussion summary is required to complete a follow-up')
      .isLength({ min: 2, max: 1000 })
      .withMessage('Discussion summary must be between 2 and 1000 characters'),
    body('response')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Lead response cannot exceed 500 characters'),
    body('statusAfter')
      .optional()
      .isIn(LEAD_STATUSES)
      .withMessage(`Status must be one of: ${LEAD_STATUSES.join(', ')}`),
    body('nextFollowUpDate')
      .optional({ values: 'falsy' })
      .isISO8601()
      .withMessage('Next follow-up date must be a valid date (YYYY-MM-DD)'),
  ],
  validateRequest,
  completeFollowUp
);

module.exports = router;