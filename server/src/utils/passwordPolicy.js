const { z } = require('zod');

const COMMON_PASSWORDS = new Set([
    'password',
    'password123',
    '1234567890',
    '12345678',
    '123456789',
    'qwertyuiop',
    'admin12345',
    'orbit12345',
    'veriflow12345',
    'letmein123',
    'welcome123',
    'iloveyou123'
]);

const passwordSchema = z.string()
    .min(10, 'Password must be at least 10 characters')
    .max(128, 'Password must not exceed 128 characters')
    .refine(val => !COMMON_PASSWORDS.has(val.toLowerCase()), {
        message: 'Password is too common, please choose a stronger password'
    });

module.exports = {
    COMMON_PASSWORDS,
    passwordSchema
};
