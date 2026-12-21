/**
 * Validates critical environment variables on server startup.
 * Fails fast with a clear message instead of crashing unpredictably mid-request.
 */
const validateEnv = () => {
  const requiredVars = ['MONGO_URI', 'JWT_SECRET'];
  const missing = requiredVars.filter(
    (key) => !process.env[key] || !process.env[key].trim()
  );

  if (missing.length > 0) {
    console.error(
      `Startup Error: Missing required environment variable(s) in server/.env: ${missing.join(', ')}`
    );
    process.exit(1);
  }

  // Warn if JWT_SECRET is too short for production security
  if (process.env.JWT_SECRET.length < 32) {
    console.warn(
      'Security Warning: JWT_SECRET is shorter than 32 characters. Use a long random string before production deployment.'
    );
  }
};

module.exports = validateEnv;