const os = require('os');
const mongoose = require('mongoose');
const request = require('supertest');
const User = require('../models/User');
const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const Counter = require('../models/Counter');

const TEST_OPERATOR = {
  name: 'Test Operator',
  username: 'testadmin',
  password: 'TestPassword@123',
};

/**
 * Connects Mongoose to the isolated local test database (lms_test_db).
 */
const connectTestDB = async () => {
  const uri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/lms_test_db';

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      family: 4, // Forces IPv4 (127.0.0.1) on Windows
      runtimeAdapters: { os }, // Prevents dynamic import('os') failure inside Jest VM
    });
  }

  // Safety guard: refuse to run if accidentally pointed at production/dev DB
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes('test')) {
    throw new Error(
      `Refusing to run tests on non-test database "${dbName}". Check TEST_MONGO_URI.`
    );
  }
};

/**
 * Clears all collections inside lms_test_db while preserving Mongoose indexes.
 */
const clearTestDB = async () => {
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes('test')) {
    throw new Error(`Safety guard blocked clearing non-test DB: ${dbName}`);
  }

  await Promise.all([
    User.deleteMany({}),
    Lead.deleteMany({}),
    Interaction.deleteMany({}),
    Counter.deleteMany({}),
  ]);
};

/**
 * Closes the MongoDB connection cleanly after a test suite completes.
 */
const closeTestDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

/**
 * Seeds the single test operator and logs in via /api/auth/login to obtain a real JWT.
 */
const seedAndLoginOperator = async (app) => {
  await User.create(TEST_OPERATOR);

  const loginRes = await request(app).post('/api/auth/login').send({
    username: TEST_OPERATOR.username,
    password: TEST_OPERATOR.password,
  });

  if (loginRes.statusCode !== 200 || !loginRes.body?.data?.token) {
    throw new Error(
      `Test operator login failed (${loginRes.statusCode}): ${JSON.stringify(loginRes.body)}`
    );
  }

  return {
    token: loginRes.body.data.token,
    user: loginRes.body.data.user,
  };
};

module.exports = {
  TEST_OPERATOR,
  connectTestDB,
  clearTestDB,
  closeTestDB,
  seedAndLoginOperator,
};