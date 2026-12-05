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

const router = express.Router();

// Note: Intentionally NO /register route (single-operator system)

// POST /api/auth/login
router.post(
  '/login',
  [
    body('username')
      .trim()
      .notEmpty()
      .withMessage('Username is required'),
    body('password')
      .notEmpty()
      .withMessage('Password is required'),
  ],
  validateRequest,
  loginOperator
);

// GET /api/auth/me (Protected)
router.get('/me', protect, getMe);

// PUT /api/auth/change-password (Protected)
router.put(
  '/change-password',
  protect,
  [
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 6 })
      .withMessage('New password must be at least 6 characters long'),
  ],
  validateRequest,
  changePassword
);

// POST /api/auth/logout (Protected)
router.post('/logout', protect, logoutOperator);

module.exports = router;