const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');
const { passwordSchema } = require('../../utils/passwordPolicy');

const registerSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1, 'Name is required').max(100),
        email: z.string().trim().email('Invalid email address').max(255),
        password: passwordSchema,
        orgName: z.string().trim().max(100).optional(),
        role: z.string().optional() // Ignored by controller, permitted for backward compatibility
    }).strict().refine(data => data.password.toLowerCase() !== data.email.toLowerCase(), {
        message: 'Password cannot be the same as your email address',
        path: ['password']
    })
});

const loginSchema = z.object({
    body: z.object({
        email: z.string().trim().email('Invalid email address').max(255),
        password: z.string().min(1, 'Password is required').max(128)
    }).strict()
});

const forgotPasswordSchema = z.object({
    body: z.object({
        email: z.string().trim().email('Invalid email address').max(255)
    }).strict()
});

const resetPasswordSchema = z.object({
    params: z.object({
        token: z.string().min(1).max(512)
    }),
    body: z.object({
        password: passwordSchema
    }).strict()
});

const changePasswordSchema = z.object({
    body: z.object({
        currentPassword: z.string().min(1, 'Current password is required').max(128),
        newPassword: passwordSchema
    }).strict()
});

const updateProfileSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1).max(100).optional(),
        avatar: z.string().max(1024).optional(),
        delegatedTo: objectIdSchema.nullable().optional(),
        delegationActive: z.boolean().optional()
    }).strict()
});

const getUsersSchema = z.object({
    query: z.object({
        search: z.string().max(100).optional(),
        role: z.string().max(50).optional()
    }).optional()
});

const verifyEmailSchema = z.object({
    body: z.object({
        token: z.string().min(1, 'Token is required').max(512)
    }).strict()
});

const resendVerificationSchema = z.object({
    body: z.object({
        email: z.string().trim().email('Invalid email address').max(255)
    }).strict()
});

module.exports = {
    registerSchema,
    loginSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    updateProfileSchema,
    getUsersSchema,
    verifyEmailSchema,
    resendVerificationSchema,
    changePasswordSchema
};
