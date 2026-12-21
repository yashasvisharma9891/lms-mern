const rateLimit = require('express-rate-limit');

const isTestEnv = () => process.env.NODE_ENV === 'test';

/**
 * General API rate limiter:
 * Protects all /api routes from accidental infinite loops or abuse.
 * Allows 200 requests per 15-minute window per IP.
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 200,
  standardHeaders: true, // Sends RateLimit-* headers
  legacyHeaders: false,
  skip: isTestEnv,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests from this IP. Please slow down and try again shortly.',
      data: null,
    });
  },
});

/**
 * Strict authentication rate limiter:
 * Stops brute-force password guessing on /api/auth/login and /api/auth/change-password.
 * Allows 10 attempts per 15-minute window per IP.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message:
        'Too many authentication attempts. Please wait 15 minutes before trying again.',
      data: null,
    });
  },
});

module.exports = {
  apiLimiter,
  authLimiter,
};