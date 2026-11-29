const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { z } = require('zod');

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.union([
        z.string().regex(/^\d+$/).transform(Number),
        z.number()
    ]).default(5000),
    MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
    JWT_SECRET: z.string().min(8, 'JWT_SECRET must be at least 8 characters'),
    JWT_EXPIRES_IN: z.string().default('7d'),
    REDIS_URL: z.string().optional(),
    REDIS_HOST: z.string().optional(),
    REDIS_PORT: z.union([
        z.string().regex(/^\d+$/).transform(Number),
        z.number()
    ]).optional(),
    EMAIL_DRIVER: z.enum(['log', 'resend', 'mailpit']).default('log'),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_PROVIDER_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().default('noreply@veriflow.com'),
    WORKER_INLINE: z.union([
        z.boolean(),
        z.enum(['true', 'false', '1', '0']).transform(v => v === 'true' || v === '1')
    ]).default(false),
    FRONTEND_URL: z.string().default('http://localhost:5173'),
    API_BASE_URL: z.string().optional(),
    MAILPIT_HOST: z.string().default('127.0.0.1'),
    MAILPIT_PORT: z.string().default('8025')
});

/**
 * Validates environment variables and throws on error listing only the missing/invalid variable NAMES (never values).
 */
const validateEnv = (sourceEnv = process.env) => {
    // In test environment, provide fallbacks for required variables if not set
    const envToValidate = { ...sourceEnv };
    if (envToValidate.NODE_ENV === 'test') {
        if (!envToValidate.MONGO_URI) envToValidate.MONGO_URI = 'mongodb://127.0.0.1:27017/orbit_test';
        if (!envToValidate.JWT_SECRET) envToValidate.JWT_SECRET = 'supersecretjwtkey123';
    }

    const result = envSchema.safeParse(envToValidate);

    if (!result.success) {
        // Collect missing / invalid variable names only
        const invalidNames = result.error.issues.map(issue => {
            const fieldName = issue.path.join('.') || 'unknown';
            return `${fieldName} (${issue.message})`;
        });

        const errorMsg = `Environment validation failed at boot. Missing or invalid variables:\n  - ${invalidNames.join('\n  - ')}`;
        throw new Error(errorMsg);
    }

    return result.data;
};

// Evaluate and freeze configuration for application runtime
let env;
try {
    env = validateEnv(process.env);
} catch (err) {
    if (process.env.NODE_ENV !== 'test') {
        console.error(err.message);
        process.exit(1);
    }
    // In test runner, initialize with default test environment
    env = validateEnv({
        NODE_ENV: 'test',
        MONGO_URI: 'mongodb://127.0.0.1:27017/orbit_test',
        JWT_SECRET: 'supersecretjwtkey123'
    });
}

module.exports = {
    env,
    envSchema,
    validateEnv
};
