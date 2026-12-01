// Middleware 1: Catches any request to an API URL that does not exist (404)
const notFound = (req, res, next) => {
  const error = new Error(`Route not found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error); // Forward this error to the global errorHandler below
};

// Middleware 2: Global Error Handler (Express recognizes it by its 4 parameters)
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  let message = err.message || 'Internal Server Error';

  // Handle invalid MongoDB ObjectId (e.g., /api/leads/12345)
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = 'Invalid ID format provided.';
  }

  // Handle MongoDB duplicate key error (e.g., duplicate mobile number)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value detected for ${duplicateField}. Record already exists.`;
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  }

  // Log detailed stack trace in terminal during development for easy debugging
  if (process.env.NODE_ENV !== 'production') {
    console.error('Error Stack:', err.stack);
  }

  // Always send our consistent JSON format: { success, message, data }
  res.status(statusCode).json({
    success: false,
    message,
    data: null,
  });
};

module.exports = { notFound, errorHandler };