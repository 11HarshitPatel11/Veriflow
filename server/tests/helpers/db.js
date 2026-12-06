const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null;

const connectDB = async () => {
    mongod = await MongoMemoryServer.create({
        instance: {
            launchTimeout: 60000
        }
    });
    const uri = mongod.getUri();
    await mongoose.connect(uri);
};

const clearDB = async () => {
    if (mongoose.connection.readyState !== 0) {
        const collections = mongoose.connection.collections;
        for (const key in collections) {
            await collections[key].deleteMany({});
        }
    }
};

const closeDB = async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
    if (mongod) {
        await mongod.stop();
    }
};

module.exports = {
    connectDB,
    clearDB,
    closeDB
};
