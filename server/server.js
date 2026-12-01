// 1. Load environment variables from .env before anything else
const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

// 2. Initialize the Express application
const app = express();

// 3. Security & Core Middleware
app.use(helmet()); // Adds protective HTTP headers
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
); // Allows our React frontend to communicate with this backend
app.use(express.json({ limit: '1mb' })); // Parses incoming JSON payloads
app.use(express.urlencoded({ extended: true })); // Parses URL-encoded form data

// Log incoming HTTP requests in development mode
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 4. Health Check Route (verifies the server is alive)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'LMS Backend API is running smoothly.',
    data: {
      status: 'OK',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    },
  });
});

// 5. Error Handling Middleware (MUST be placed AFTER all routes)
app.use(notFound);
app.use(errorHandler);

// 6. Connect to MongoDB and start listening (skipped during automated tests)
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT}`
    );
  });
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

// Export app so automated tests (Supertest in Phase 17) can import it directly
module.exports = app;