const express = require('express');
const request = require('supertest');
const { setRefreshCookie, clearRefreshCookie, COOKIE_NAME, LEGACY_COOKIE_NAME } = require('../src/modules/auth/token.service');
const { getAllowedOrigins, corsOriginDelegate } = require('../src/utils/corsOrigins');
const app = require('../src/app');

describe('Production Cross-Domain Cookie, CORS, and Trust Proxy', () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalFrontendUrl = process.env.FRONTEND_URL;

    afterEach(() => {
        process.env.NODE_ENV = originalNodeEnv;
        if (originalFrontendUrl === undefined) {
            delete process.env.FRONTEND_URL;
        } else {
            process.env.FRONTEND_URL = originalFrontendUrl;
        }
    });

    it('sets Set-Cookie with SameSite=None, Secure, HttpOnly, and no Domain attribute in NODE_ENV=production', async () => {
        process.env.NODE_ENV = 'production';
        const testApp = express();
        testApp.post('/set', (req, res) => {
            setRefreshCookie(res, 'raw_refresh_token_value');
            res.status(200).json({ ok: true });
        });
        testApp.post('/clear', (req, res) => {
            clearRefreshCookie(res);
            res.status(200).json({ ok: true });
        });

        const setRes = await request(testApp).post('/set');
        const setCookieHeader = setRes.headers['set-cookie'][0];
        expect(setCookieHeader).toContain(`${COOKIE_NAME}=raw_refresh_token_value`);
        expect(setCookieHeader).toMatch(/SameSite=None/i);
        expect(setCookieHeader).toMatch(/;\s*Secure\b/i);
        expect(setCookieHeader).toMatch(/;\s*HttpOnly\b/i);
        expect(setCookieHeader).not.toMatch(/;\s*Domain=/i);

        const clearRes = await request(testApp).post('/clear');
        const clearCookies = clearRes.headers['set-cookie'];
        expect(clearCookies.some((c) => c.startsWith(`${COOKIE_NAME}=`) && /SameSite=None/i.test(c) && /Secure/i.test(c))).toBe(true);
        expect(clearCookies.some((c) => c.startsWith(`${LEGACY_COOKIE_NAME}=`) && /SameSite=None/i.test(c) && /Secure/i.test(c))).toBe(true);
    });

    it('enforces comma-separated FRONTEND_URL allowlist without wildcards in production', () => {
        process.env.NODE_ENV = 'production';
        process.env.FRONTEND_URL = 'https://veriflow.vercel.app/, *, https://preview.veriflow.vercel.app';

        const allowed = getAllowedOrigins();
        expect(allowed).toEqual(['https://veriflow.vercel.app', 'https://preview.veriflow.vercel.app']);
        expect(allowed).not.toContain('*');

        corsOriginDelegate('https://veriflow.vercel.app', (err, ok) => {
            expect(err).toBeNull();
            expect(ok).toBe(true);
        });
        corsOriginDelegate('https://evil.example.com', (err) => {
            expect(err).toBeInstanceOf(Error);
            expect(err.message).toBe('Not allowed by CORS');
        });
    });

    it('configures Express trust proxy to 1 for Render/Nginx reverse proxies', () => {
        expect(app.get('trust proxy')).toBe(1);
    });
});
