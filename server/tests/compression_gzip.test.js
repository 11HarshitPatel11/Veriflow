const request = require('supertest');
const app = require('../src/app');

describe('Server Gzip Compression Middleware', () => {
    it('returns content-encoding: gzip for >1KB JSON responses when accept-encoding: gzip is set', async () => {
        // Long path ensures the 404 JSON payload from app's error/not-found handler exceeds compression's 1KB default threshold
        const longPath = `/api/${'probe-'.repeat(220)}`;
        const res = await request(app)
            .get(longPath)
            .set('Accept-Encoding', 'gzip');

        expect(res.status).toBe(404);
        expect(res.headers['content-encoding']).toBe('gzip');
    });
});
