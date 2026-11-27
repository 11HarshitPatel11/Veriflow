const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const app = require('../src/app');
const User = require('../src/modules/auth/user.model');
const Session = require('../src/modules/auth/session.model');
const { connectDB, clearDB, closeDB } = require('./helpers');

describe('STEP 1: Token Model & Session Management', () => {
    let testUser;
    const testPassword = 'Password123!';

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();

        testUser = await User.create({
            name: 'Token Test User',
            email: 'tokentest@orbit.local',
            password: testPassword,
            organizations: []
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    it('login issues an access JWT with { id, sid } and sets an httpOnly, SameSite=Lax refresh cookie', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        expect(res.status).toBe(200);
        expect(res.body.token).toBeDefined();

        // Verify access token payload
        const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
        expect(decoded.id).toBe(testUser._id.toString());
        expect(decoded.sid).toBeDefined();

        // Verify session was created in DB
        const session = await Session.findById(decoded.sid);
        expect(session).not.toBeNull();
        expect(session.userId.toString()).toBe(testUser._id.toString());
        expect(session.revokedAt).toBeNull();
        expect(session.familyId).toBeDefined();

        // Verify cookie
        const cookies = res.headers['set-cookie'];
        expect(cookies).toBeDefined();
        const refreshCookie = cookies.find(c => c.startsWith('orbit_refresh_token='));
        expect(refreshCookie).toBeDefined();
        expect(refreshCookie).toMatch(/HttpOnly/i);
        expect(refreshCookie).toMatch(/SameSite=Lax/i);
        expect(refreshCookie).toMatch(/Path=\/api\/auth/i);
    });

    it('POST /auth/refresh rotates the refresh token and issues a new access token with new sid', async () => {
        // 1. Log in to get initial cookie and token
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const cookies = loginRes.headers['set-cookie'];
        const oldDecoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);

        // 2. Call refresh with cookie and X-Requested-With header
        const refreshRes = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', cookies)
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(refreshRes.status).toBe(200);
        expect(refreshRes.body.token).toBeDefined();

        const newDecoded = jwt.verify(refreshRes.body.token, process.env.JWT_SECRET);
        expect(newDecoded.id).toBe(testUser._id.toString());
        expect(newDecoded.sid).not.toBe(oldDecoded.sid);

        // Verify old session was marked revoked and replaced
        const oldSession = await Session.findById(oldDecoded.sid);
        expect(oldSession.revokedAt).not.toBeNull();
        expect(oldSession.replacedBy.toString()).toBe(newDecoded.sid);

        // Verify new session belongs to the same family
        const newSession = await Session.findById(newDecoded.sid);
        expect(newSession.revokedAt).toBeNull();
        expect(newSession.familyId).toBe(oldSession.familyId);

        // Verify new cookie was set
        const newCookies = refreshRes.headers['set-cookie'];
        const newRefreshCookie = newCookies.find(c => c.startsWith('orbit_refresh_token='));
        expect(newRefreshCookie).toBeDefined();
    });

    it('REUSE DETECTION: presenting an already-rotated refresh token revokes the entire family and returns 401', async () => {
        // 1. Log in
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const initialCookies = loginRes.headers['set-cookie'];
        const initialDecoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);

        // 2. Legitimate refresh
        const firstRefresh = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', initialCookies)
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(firstRefresh.status).toBe(200);
        const secondDecoded = jwt.verify(firstRefresh.body.token, process.env.JWT_SECRET);

        // 3. Attacker presents the OLD (already rotated) initial cookie
        const reuseRes = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', initialCookies)
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(reuseRes.status).toBe(401);
        expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSE_DETECTED');

        // Verify the entire family is now revoked!
        const session1 = await Session.findById(initialDecoded.sid);
        const session2 = await Session.findById(secondDecoded.sid);
        expect(session1.revokedAt).not.toBeNull();
        expect(session2.revokedAt).not.toBeNull();

        // 4. Legitimate user trying to use the second token also gets rejected
        const legitimateUserRes = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', firstRefresh.headers['set-cookie'])
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(legitimateUserRes.status).toBe(401);
    });

    it('POST /auth/refresh rejects expired refresh tokens with 401', async () => {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

        await Session.create({
            userId: testUser._id,
            tokenHash,
            familyId: crypto.randomUUID(),
            expiresAt: new Date(Date.now() - 1000) // Expired 1 second ago
        });

        const res = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', [`orbit_refresh_token=${rawToken}`])
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('REFRESH_TOKEN_EXPIRED');
    });

    it('protect middleware blocks requests when the session is revoked', async () => {
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const token = loginRes.body.token;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Verify valid access before revocation
        const validRes = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${token}`);
        expect(validRes.status).toBe(200);

        // Revoke the session directly and invalidate cache
        const { invalidateSessionCache } = require('../src/modules/auth/token.service');
        await Session.findByIdAndUpdate(decoded.sid, { revokedAt: new Date() });
        invalidateSessionCache(decoded.sid);

        // Request should now be rejected with 401 SESSION_REVOKED
        const blockedRes = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${token}`);

        expect(blockedRes.status).toBe(401);
        expect(blockedRes.body.error.code).toBe('SESSION_REVOKED');
    });

    it('POST /auth/logout revokes the current session and clears the cookie', async () => {
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const token = loginRes.body.token;
        const cookies = loginRes.headers['set-cookie'];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const logoutRes = await request(app)
            .post('/api/auth/logout')
            .set('Authorization', `Bearer ${token}`)
            .set('Cookie', cookies)
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(logoutRes.status).toBe(200);

        // Verify session is revoked
        const session = await Session.findById(decoded.sid);
        expect(session.revokedAt).not.toBeNull();

        // Verify cookie cleared
        const setCookies = logoutRes.headers['set-cookie'];
        expect(setCookies.some(c => c.startsWith('orbit_refresh_token=;') || c.includes('Max-Age=0'))).toBe(true);
    });

    it('POST /auth/logout-all revokes all sessions for the user', async () => {
        // Create 2 sessions
        const loginRes1 = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const loginRes2 = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const token2 = loginRes2.body.token;
        const sid1 = jwt.verify(loginRes1.body.token, process.env.JWT_SECRET).sid;
        const sid2 = jwt.verify(token2, process.env.JWT_SECRET).sid;

        const logoutAllRes = await request(app)
            .post('/api/auth/logout-all')
            .set('Authorization', `Bearer ${token2}`)
            .set('X-Requested-With', 'XMLHttpRequest');

        expect(logoutAllRes.status).toBe(200);

        const s1 = await Session.findById(sid1);
        const s2 = await Session.findById(sid2);
        expect(s1.revokedAt).not.toBeNull();
        expect(s2.revokedAt).not.toBeNull();
    });

    it('GET /auth/sessions lists active sessions and marks current session', async () => {
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const token = loginRes.body.token;
        const sid = jwt.verify(token, process.env.JWT_SECRET).sid;

        const sessionsRes = await request(app)
            .get('/api/auth/sessions')
            .set('Authorization', `Bearer ${token}`);

        expect(sessionsRes.status).toBe(200);
        expect(Array.isArray(sessionsRes.body)).toBe(true);
        expect(sessionsRes.body.length).toBe(1);
        expect(sessionsRes.body[0].id).toBe(sid);
        expect(sessionsRes.body[0].isCurrent).toBe(true);
    });

    it('DELETE /auth/sessions/:id revokes a specific session', async () => {
        const loginRes1 = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });
        const loginRes2 = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const sid1 = jwt.verify(loginRes1.body.token, process.env.JWT_SECRET).sid;
        const token2 = loginRes2.body.token;

        const deleteRes = await request(app)
            .delete(`/api/auth/sessions/${sid1}`)
            .set('Authorization', `Bearer ${token2}`);

        expect(deleteRes.status).toBe(200);

        const s1 = await Session.findById(sid1);
        expect(s1.revokedAt).not.toBeNull();
    });

    it('CSRF protection: POST /auth/refresh without X-Requested-With returns 403', async () => {
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: testUser.email, password: testPassword });

        const cookies = loginRes.headers['set-cookie'];

        const res = await request(app)
            .post('/api/auth/refresh')
            .set('Cookie', cookies);
            // Omitting X-Requested-With header

        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('CSRF_PROTECTION_FAILED');
    });
});
