const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');

// Load .env reliably regardless of which folder the command is run from
dotenv.config({ path: path.join(__dirname, '../.env') });

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Enforce single-operator rule: check if ANY operator account already exists
    const existingOperatorCount = await User.countDocuments();

    if (existingOperatorCount > 0) {
      const existingUser = await User.findOne();
      console.log(
        `Operator account already exists (username: "${existingUser.username}"). Skipping seed.`
      );
      await mongoose.connection.close();
      process.exit(0);
    }

    const name = process.env.ADMIN_NAME || 'LMS Operator';
    const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || 'Admin@123';

    // Password is automatically hashed by the pre('save') hook in User.js
    const operator = await User.create({
      name,
      username,
      password,
    });

    console.log('Single operator account created successfully!');
    console.log(`Name:     ${operator.name}`);
    console.log(`Username: ${operator.username}`);
    console.log('Password: [loaded from .env ADMIN_PASSWORD]');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error(`Seed failed: ${error.message}`);
    await mongoose.connection.close();
    process.exit(1);
  }
};

seedAdmin();