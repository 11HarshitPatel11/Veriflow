const request = require('supertest');
const app = require('../src/app');
const { _setRedisClientForTesting } = require('../src/config/redis');

describe('Rate Limiter Redis Fail-Closed (Item 1a)', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
        process.env = { ...originalEnv };
        _setRedisClientForTesting(null, false);
    });

    test('in NODE_ENV=production, if Redis is unavailable, auth routes return 503 SERVICE_UNAVAILABLE', async () => {
        process.env.NODE_ENV = 'production';
        _setRedisClientForTesting(null, false); // Redis unavailable

        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: 'test@example.com', password: 'password123' });

        expect(res.status).toBe(503);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
        expect(res.body.message).toMatch(/temporarily unavailable/i);
    });

    test('in NODE_ENV=production, registration also fails closed with 503 when Redis is unavailable', async () => {
        process.env.NODE_ENV = 'production';
        _setRedisClientForTesting(null, false);

        const res = await request(app)
            .post('/api/auth/register')
            .send({ name: 'Test', email: 'test@example.com', password: 'password123' });

        expect(res.status).toBe(503);
        expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
    });

    test('in NODE_ENV=development/test, auth routes do not fail closed with 503 when Redis is unavailable', async () => {
        process.env.NODE_ENV = 'test';
        _setRedisClientForTesting(null, false);

        // A malformed payload in test mode returns 400 or 401, not 503
        const res = await request(app)
            .post('/api/auth/login')
            .send({});

        expect(res.status).toBe(400); // Zod validation rejects empty body with 400, not 503
    });
});
