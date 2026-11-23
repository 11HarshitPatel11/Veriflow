const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const inviteMemberSchema = z.object({
    body: z.object({
        email: z.string().trim().email('Invalid email').max(255),
        role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'])
    }).strict()
});

const validateTokenSchema = z.object({
    params: z.object({
        token: z.string().min(1).max(1024)
    })
});

const acceptInviteSchema = z.object({
    body: z.object({
        token: z.string().min(1).max(1024)
    }).strict()
});

const inviteIdParamSchema = z.object({
    params: z.object({
        id: objectIdSchema,
        orgId: objectIdSchema.optional()
    })
});

module.exports = {
    inviteMemberSchema,
    validateTokenSchema,
    acceptInviteSchema,
    inviteIdParamSchema
};
