const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protects private routes by verifying the Bearer JWT in the Authorization header.
 * Attaches the authenticated operator object to req.user.
 */
const protect = async (req, res, next) => {
  try {
    let token = null;

    // Expect header format: Authorization: Bearer <token>
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Please log in to continue.',
        data: null,
      });
    }

    // Verify token signature and expiration using JWT_SECRET
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch operator from database (password is excluded automatically via select: false)
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Operator account no longer exists. Please log in again.',
        data: null,
      });
    }

    // Attach operator to the request object for downstream controllers
    req.user = user;
    next();
  } catch (error) {
    let message = 'Invalid or expired session token. Please log in again.';
    if (error.name === 'TokenExpiredError') {
      message = 'Session expired. Please log in again.';
    }

    return res.status(401).json({
      success: false,
      message,
      data: null,
    });
  }
};

module.exports = { protect };