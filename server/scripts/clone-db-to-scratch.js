const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

(async () => {
    try {
        const sourceUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/orbit';
        const targetUri = sourceUri.replace(/\/orbit(\?|$)/, '/orbit_scratch$1');

        console.log(`Connecting to Source: ${sourceUri.replace(/\/\/.*@/, '//<redacted>@')}`);
        const sourceConn = await mongoose.createConnection(sourceUri).asPromise();

        console.log(`Connecting to Scratch DB: ${targetUri.replace(/\/\/.*@/, '//<redacted>@')}`);
        const targetConn = await mongoose.createConnection(targetUri).asPromise();

        // Drop existing scratch database
        await targetConn.dropDatabase();
        console.log('Dropped existing orbit_scratch database.');

        const sourceDb = sourceConn.db;
        const targetDb = targetConn.db;

        const collections = await sourceDb.listCollections().toArray();
        console.log(`Cloning ${collections.length} collections into orbit_scratch:`);

        for (const col of collections) {
            const colName = col.name;
            if (colName.startsWith('system.')) continue;

            const docs = await sourceDb.collection(colName).find({}).toArray();
            if (docs.length > 0) {
                await targetDb.collection(colName).insertMany(docs);
            }
            console.log(`  - Cloned ${colName}: ${docs.length} documents`);
        }

        console.log('Database clone to orbit_scratch completed successfully.');

        await sourceConn.close();
        await targetConn.close();
    } catch (err) {
        console.error('Clone failed:', err);
        process.exit(1);
    }
})();
