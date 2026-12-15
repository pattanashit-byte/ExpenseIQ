const mongoose = require('mongoose');

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri || mongoUri.includes('<username>') || mongoUri.includes('<password>')) {
    throw new Error(
      'MONGO_URI is missing or still contains placeholder values in server/.env'
    );
  }

  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(
    `MongoDB Connected: ${conn.connection.host} (Database: ${conn.connection.name})`
  );

  return conn;
};

module.exports = connectDB;
