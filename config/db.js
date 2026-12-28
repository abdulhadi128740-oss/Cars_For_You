const mongoose = require('mongoose');
const config = require('./env');

async function connectDB() {
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('Database connected');
}

module.exports = { connectDB };
