const mongoose = require('mongoose');

// Connects our Express app to MongoDB using the URI stored in .env
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host} (DB: ${conn.connection.name})`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    // Exit the process with failure code 1 if database cannot connect
    process.exit(1);
  }
};

module.exports = connectDB;