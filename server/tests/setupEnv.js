// Runs before any test file imports server.js
process.env.NODE_ENV = 'test';
process.env.TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/lms_test_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'lms_automated_test_secret_key_min_32_chars_long';
process.env.JWT_EXPIRES_IN = '1d';