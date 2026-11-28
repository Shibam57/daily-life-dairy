const mongoose = require('mongoose');
module.exports = async function connectDB() {
  const connection = await mongoose.connect(process.env.MONGODB_URL,{serverSelectionTimeoutMS:10000});
  // Wait for indexes before accepting traffic, including unique username/email.
  await Promise.all([require('../models/user.model').init(),require('../models/data.model').init()]);
  console.log('MongoDB connected successfully');
  return connection;
};
