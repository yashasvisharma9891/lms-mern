const express = require('express');
const { body } = require('express-validator');
const {
  loginOperator,
  getMe,
  changePassword,
  logoutOperator,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const { authLimiter } = require('../middleware/rateLimitMiddleware');

const router = express.Router();

// Note: Intentionally NO /register route (single-operator system)

// POST /api/auth/login (Rate-limited against brute-force attempts)
router.post(
  '/login',
  authLimiter,
  [
    body('username')
      .trim()
      .notEmpty()
      .withMessage('Username is required')
      .isString()
      .withMessage('Username must be text'),
    body('password')
      .notEmpty()
      .withMessage('Password is required')
      .isString()
      .withMessage('Password must be text'),
  ],
  validateRequest,
  loginOperator
);

// GET /api/auth/me (Protected)
router.get('/me', protect, getMe);

// PUT /api/auth/change-password (Protected + Rate-limited)
router.put(
  '/change-password',
  protect,
  authLimiter,
  [
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required')
      .isString()
      .withMessage('Current password must be text'),
    body('newPassword')
      .isString()
      .withMessage('New password must be text')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters long'),
  ],
  validateRequest,
  changePassword
);

// POST /api/auth/logout (Protected)
router.post('/logout', protect, logoutOperator);

module.exports = router;