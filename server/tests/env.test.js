const { validateEnv } = require('../src/config/env');

describe('Environment Validation with Zod (Step 2)', () => {
    test('succeeds with valid minimal environment', () => {
        const validConfig = {
            NODE_ENV: 'development',
            MONGO_URI: 'mongodb://localhost:27017/orbit_dev',
            JWT_SECRET: 'super_secret_jwt_key_123',
            EMAIL_DRIVER: 'log',
            WORKER_INLINE: 'true',
            REDIS_URL: 'redis://localhost:6379'
        };

        const parsed = validateEnv(validConfig);
        expect(parsed.NODE_ENV).toBe('development');
        expect(parsed.MONGO_URI).toBe('mongodb://localhost:27017/orbit_dev');
        expect(parsed.JWT_SECRET).toBe('super_secret_jwt_key_123');
        expect(parsed.EMAIL_DRIVER).toBe('log');
        expect(parsed.WORKER_INLINE).toBe(true);
        expect(parsed.REDIS_URL).toBe('redis://localhost:6379');
    });

    test('fails fast when required variables are missing and lists variable NAMES only', () => {
        const invalidConfig = {
            NODE_ENV: 'production',
            // Missing MONGO_URI and JWT_SECRET
            RESEND_API_KEY: 're_secret_key_that_must_not_leak_123'
        };

        expect(() => validateEnv(invalidConfig)).toThrow();

        try {
            validateEnv(invalidConfig);
        } catch (err) {
            // Must list the missing variable names
            expect(err.message).toContain('MONGO_URI');
            expect(err.message).toContain('JWT_SECRET');

            // Must NEVER print the value of RESEND_API_KEY or any other secret
            expect(err.message).not.toContain('re_secret_key_that_must_not_leak_123');
        }
    });

    test('rejects invalid EMAIL_DRIVER enum', () => {
        const badDriverConfig = {
            NODE_ENV: 'development',
            MONGO_URI: 'mongodb://localhost:27017/orbit',
            JWT_SECRET: 'secretkey123',
            EMAIL_DRIVER: 'unsupported_driver'
        };

        expect(() => validateEnv(badDriverConfig)).toThrow();
        try {
            validateEnv(badDriverConfig);
        } catch (err) {
            expect(err.message).toContain('EMAIL_DRIVER');
        }
    });

    test('coerces WORKER_INLINE string to boolean correctly', () => {
        const configTrue = {
            NODE_ENV: 'development',
            MONGO_URI: 'mongodb://localhost:27017/orbit',
            JWT_SECRET: 'secretkey123',
            WORKER_INLINE: 'true'
        };
        expect(validateEnv(configTrue).WORKER_INLINE).toBe(true);

        const configFalse = {
            NODE_ENV: 'development',
            MONGO_URI: 'mongodb://localhost:27017/orbit',
            JWT_SECRET: 'secretkey123',
            WORKER_INLINE: 'false'
        };
        expect(validateEnv(configFalse).WORKER_INLINE).toBe(false);
    });
});
