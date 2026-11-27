const request = require('supertest');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const app = require('../src/app');
const { connectDB, closeDB } = require('./helpers');
const { gracefulShutdown, setIsShuttingDownForTesting } = require('../src/utils/shutdown');
const { _setRedisClientForTesting } = require('../src/config/redis');

describe('Health, Readiness & Graceful Shutdown (Step 4)', () => {
    beforeAll(async () => {
        await connectDB();
    });

    afterAll(async () => {
        setIsShuttingDownForTesting(false);
        await closeDB();
    });

    afterEach(() => {
        setIsShuttingDownForTesting(false);
        _setRedisClientForTesting(null, false);
    });

    test('GET /health returns 200 with status healthy and uptime', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('healthy');
        expect(typeof res.body.uptime).toBe('number');
        expect(res.body.timestamp).toBeDefined();
    });

    test('GET /ready returns 200 ready when MongoDB is connected', async () => {
        const res = await request(app).get('/ready');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('ready');
        expect(res.body.checks.database).toBe('connected');
    });

    test('GET /ready returns 503 when required service is disconnected in production', async () => {
        const originalEnv = process.env.NODE_ENV;
        try {
            process.env.NODE_ENV = 'production';
            _setRedisClientForTesting(null, false); // Redis missing in prod

            const res = await request(app).get('/ready');
            expect(res.status).toBe(503);
            expect(res.body.status).toBe('not_ready');
            expect(res.body.checks.redis).toBe('disconnected');
        } finally {
            process.env.NODE_ENV = originalEnv;
        }
    });

    test('Graceful shutdown completes an in-flight request and rejects subsequent requests', async () => {
        const testApp = express();
        let inFlightCompleted = false;
        let requestStartedResolver;
        const requestStartedPromise = new Promise(r => { requestStartedResolver = r; });

        testApp.use((req, res, next) => {
            const { getIsShuttingDown } = require('../src/utils/shutdown');
            if (getIsShuttingDown()) {
                return res.status(503).json({ message: 'Shutting down' });
            }
            next();
        });

        testApp.get('/slow-task', async (req, res) => {
            requestStartedResolver(); // Definite signal that request is actively processing
            await new Promise(resolve => setTimeout(resolve, 150));
            inFlightCompleted = true;
            res.status(200).json({ success: true, message: 'Work finished' });
        });

        const testServer = http.createServer(testApp);
        await new Promise(resolve => testServer.listen(0, resolve));
        const port = testServer.address().port;

        // 1. Initiate in-flight request via native fetch
        const inFlightPromise = fetch(`http://127.0.0.1:${port}/slow-task`).then(async (r) => ({
            status: r.status,
            body: await r.json()
        }));

        // Wait until the request has definitively arrived and started execution
        await requestStartedPromise;

        // 2. Trigger graceful shutdown while request is actively in flight
        const shutdownPromise = gracefulShutdown({
            server: testServer,
            timeoutMs: 5000,
            terminateProcess: false
        });

        // 3. A new request arriving after server.close should fail/refuse
        let newReqRefused = false;
        try {
            await fetch(`http://127.0.0.1:${port}/slow-task`);
        } catch {
            newReqRefused = true;
        }

        // 4. Await in-flight request and shutdown
        const inFlightRes = await inFlightPromise;
        await shutdownPromise;

        // In-flight request must finish completely with 200 OK
        expect(inFlightRes.status).toBe(200);
        expect(inFlightRes.body.message).toBe('Work finished');
        expect(inFlightCompleted).toBe(true);
        expect(newReqRefused).toBe(true);
    });
});
