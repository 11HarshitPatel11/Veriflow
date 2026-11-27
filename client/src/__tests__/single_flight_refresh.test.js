import { describe, it, expect, vi, beforeEach } from 'vitest';
import api, { refreshClient, setInMemoryToken, getInMemoryToken } from '../services/api';

describe('Client Axios Interceptor: Single-Flight Refresh', () => {
    beforeEach(() => {
        setInMemoryToken('expired-access-token');
        vi.restoreAllMocks();
    });

    it('concurrent 401 requests trigger exactly ONE refresh call and replay queued requests', async () => {
        let refreshCallCount = 0;
        const newAccessToken = 'fresh-new-access-token-123';

        // Mock refreshClient.post to simulate successful refresh
        vi.spyOn(refreshClient, 'post').mockImplementation(async (url) => {
            if (url === '/auth/refresh') {
                refreshCallCount++;
                // Simulate network delay for refresh
                await new Promise(r => setTimeout(r, 20));
                return {
                    status: 200,
                    data: {
                        token: newAccessToken,
                        user: { id: 'user-1', name: 'Test User' }
                    }
                };
            }
            throw new Error('Unexpected URL');
        });

        // Mock the adapter or interceptor of api instance
        let requestAttempts = {
            req1: 0,
            req2: 0,
            req3: 0
        };

        // Spy on api.request / adapter
        const originalAdapter = api.defaults.adapter;
        api.defaults.adapter = async (config) => {
            const reqKey = config.headers['X-Req-Id'];
            if (reqKey) {
                requestAttempts[reqKey]++;
            }

            // On first attempt with expired token, respond with 401
            if (config.headers.Authorization === 'Bearer expired-access-token') {
                const error = new Error('Request failed with status code 401');
                error.config = config;
                error.response = {
                    status: 401,
                    data: { success: false, message: 'Unauthorized' }
                };
                throw error;
            }

            // If token is the fresh token, succeed!
            if (config.headers.Authorization === `Bearer ${newAccessToken}`) {
                return {
                    data: { success: true, reqKey },
                    status: 200,
                    statusText: 'OK',
                    headers: {},
                    config
                };
            }

            throw new Error(`Unexpected token: ${config.headers.Authorization}`);
        };

        // Launch 3 concurrent requests that both fail with 401 on initial attempt
        const p1 = api.get('/resource/1', { headers: { 'X-Req-Id': 'req1' } });
        const p2 = api.get('/resource/2', { headers: { 'X-Req-Id': 'req2' } });
        const p3 = api.get('/resource/3', { headers: { 'X-Req-Id': 'req3' } });

        const [res1, res2, res3] = await Promise.all([p1, p2, p3]);

        // Assert that refresh was called EXACTLY ONCE
        expect(refreshCallCount).toBe(1);

        // Assert all 3 requests received successful 200 responses
        expect(res1.status).toBe(200);
        expect(res2.status).toBe(200);
        expect(res3.status).toBe(200);

        // Assert in-memory token was updated
        expect(getInMemoryToken()).toBe(newAccessToken);

        // Clean up adapter
        api.defaults.adapter = originalAdapter;
    });

    it('if refresh fails, all queued concurrent requests are rejected', async () => {
        let refreshCallCount = 0;

        vi.spyOn(refreshClient, 'post').mockImplementation(async () => {
            refreshCallCount++;
            await new Promise(r => setTimeout(r, 10));
            const err = new Error('Refresh token revoked');
            err.response = { status: 401, data: { message: 'Refresh failed' } };
            throw err;
        });

        const originalAdapter = api.defaults.adapter;
        api.defaults.adapter = async (config) => {
            const error = new Error('Unauthorized');
            error.config = config;
            error.response = { status: 401, data: { message: 'Unauthorized' } };
            throw error;
        };

        const p1 = api.get('/resource/1');
        const p2 = api.get('/resource/2');

        await expect(p1).rejects.toThrow();
        await expect(p2).rejects.toThrow();

        expect(refreshCallCount).toBe(1);
        expect(getInMemoryToken()).toBeNull();

        api.defaults.adapter = originalAdapter;
    });
});
