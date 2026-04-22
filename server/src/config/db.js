const mongoose = require('mongoose');
const logger = require('../utils/logger');

const connectDB = async () => {
    let retries = 5;
    while (retries > 0) {
        try {
            const conn = await mongoose.connect(process.env.MONGO_URI, {
                serverSelectionTimeoutMS: 5000,
            });
            logger.info(`MongoDB Connected: ${conn.connection.host}`);
            
            // Graceful shutdown handling
            process.on('SIGINT', async () => {
                await mongoose.connection.close();
                logger.info('MongoDB connection closed due to application termination');
                process.exit(0);
            });

            break; // Connection successful
        } catch (error) {
            retries -= 1;
            logger.error(`MongoDB connection error: ${error.message}. Retries left: ${retries}`);
            if (retries === 0) {
                logger.error('Could not connect to MongoDB after multiple attempts. Exiting...');
                process.exit(1);
            }
            // Wait 5 seconds before retrying
            await new Promise(res => setTimeout(res, 5000));
        }
    }
};

module.exports = connectDB;
