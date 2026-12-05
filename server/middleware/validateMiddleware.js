const { validationResult } = require('express-validator');

/**
 * Checks the result of express-validator rules defined on a route.
 * If validation fails, stops the request and sends a consistent 400 JSON error.
 */
const validateRequest = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));

    return res.status(400).json({
      success: false,
      message: formattedErrors[0].message, // First clear message for UI alerts/toasts
      data: {
        errors: formattedErrors, // Detailed per-field errors for forms
      },
    });
  }

  next();
};

module.exports = validateRequest;