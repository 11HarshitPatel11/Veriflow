const request = require('supertest');
const app = require('../src/app');
const { connectDB, clearDB, closeDB } = require('./helpers');

describe('Sanity & Test Harness', () => {
    beforeAll(async () => {
        await connectDB();
    });

    afterEach(async () => {
        await clearDB();
    });

    afterAll(async () => {
        await closeDB();
    });

    it('should respond to GET / with 200 OK without opening a port', async () => {
        const res = await request(app).get('/');
        expect(res.status).toBe(200);
        expect(res.text).toContain('Veriflow API is running securely');
    });
});
