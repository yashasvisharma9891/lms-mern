// 1. Load & validate environment variables before anything else
const dotenv = require('dotenv');
dotenv.config();

const validateEnv = require('./config/validateEnv');
if (process.env.NODE_ENV !== 'test') {
  validateEnv();
}

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { apiLimiter } = require('./middleware/rateLimitMiddleware');
const sanitizeRequest = require('./middleware/sanitizeMiddleware');

const authRoutes = require('./routes/authRoutes');
const leadRoutes = require('./routes/leadRoutes');
const interactionRoutes = require('./routes/interactionRoutes');
const followupRoutes = require('./routes/followupRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const reportRoutes = require('./routes/reportRoutes');

// 2. Initialize the Express application
const app = express();

// Trust first reverse proxy (needed for accurate IP rate-limiting on Render/Railway/Nginx)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// 3. Security, Compression & Core Middleware
app.use(helmet());
app.use(compression());

// Support comma-separated CLIENT_URL values (e.g., localhost + production URL)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, curl, server-to-server health checks)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Strip MongoDB operator keys ($ and .) from body, query & params
app.use(sanitizeRequest);

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 4. Health Check Route (kept outside rate limiter for uptime monitors)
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

// 5. Apply General API Rate Limiter & Mount Routes
app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/interactions', interactionRoutes);
app.use('/api/followups', followupRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);

// 6. Error Handling Middleware (MUST be placed AFTER all routes)
app.use(notFound);
app.use(errorHandler);

// 7. Connect to MongoDB, start server & wire graceful shutdown
const PORT = process.env.PORT || 5000;
let serverInstance = null;

const gracefulShutdown = async (signal) => {
  console.log(`\n${signal} received. Closing HTTP server and MongoDB connection...`);

  if (serverInstance) {
    serverInstance.close(async () => {
      await mongoose.connection.close();
      console.log('Clean shutdown complete.');
      process.exit(0);
    });
  } else {
    await mongoose.connection.close();
    process.exit(0);
  }
};

const startServer = async () => {
  await connectDB();
  serverInstance = app.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT}`
    );
  });

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('unhandledRejection', (err) => {
    console.error(`Unhandled Rejection: ${err.message}`);
    gracefulShutdown('unhandledRejection');
  });
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

module.exports = app;