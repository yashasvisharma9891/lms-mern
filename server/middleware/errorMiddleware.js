/**
 * Handles requests to unknown routes (404 Not Found)
 */
const notFound = (req, res, next) => {
  const error = new Error(`Route not found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Global Express error handler
 * Returns consistent JSON format and hides internal stack traces in production.
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  let message = err.message || 'Internal Server Error';

  // Invalid MongoDB ObjectId (CastError)
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = 'Invalid ID format.';
  }

  // Mongoose Schema Validation Error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  }

  // MongoDB Duplicate Key Error (11000)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `Duplicate value entered for ${duplicateField}.`;
  }

  // CORS origin rejection
  if (message.startsWith('CORS blocked')) {
    statusCode = 403;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error(`[${statusCode}] ${message}`);
  }

  const responsePayload = {
    success: false,
    message,
    data: null,
  };

  // Expose stack traces only during local development
  if (process.env.NODE_ENV === 'development') {
    responsePayload.stack = err.stack;
  }

  res.status(statusCode).json(responsePayload);
};

module.exports = {
  notFound,
  errorHandler,
};