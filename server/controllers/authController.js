const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Helper: Generates a signed JWT containing the operator's database ID
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

/**
 * @desc    Authenticate operator & return JWT token
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginOperator = async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const normalizedUsername = username.trim().toLowerCase();

    // Explicitly include password hash using .select('+password') for comparison
    const user = await User.findOne({ username: normalizedUsername }).select(
      '+password'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
        data: null,
      });
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
        data: null,
      });
    }

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          username: user.username,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get currently logged-in operator profile
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      message: 'Operator profile fetched successfully.',
      data: {
        user: {
          id: req.user._id,
          name: req.user.name,
          username: req.user.username,
          createdAt: req.user.createdAt,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Change operator password
 * @route   PUT /api/auth/change-password
 * @access  Private
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Fetch operator with password hash so we can verify currentPassword
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Operator account not found.',
        data: null,
      });
    }

    const isCurrentValid = await user.matchPassword(currentPassword);

    if (!isCurrentValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
        data: null,
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from your current password.',
        data: null,
      });
    }

    // Setting user.password and calling save() automatically hashes it via User.js pre-save hook
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Logout operator (client clears stored JWT)
 * @route   POST /api/auth/logout
 * @access  Private
 */
const logoutOperator = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  loginOperator,
  getMe,
  changePassword,
  logoutOperator,
};