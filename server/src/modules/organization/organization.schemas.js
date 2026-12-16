const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const createOrgSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1, 'Organization name is required').max(100),
        slug: z.string().trim().min(3, 'Slug must be at least 3 characters').max(50)
            .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with optional single hyphens')
            .optional(),
        description: z.string().trim().max(500).optional()
    }).strict()
});

const leaveOrgParamSchema = z.object({
    params: z.object({
        orgId: objectIdSchema
    })
});

const removeMemberParamSchema = z.object({
    params: z.object({
        orgId: objectIdSchema,
        userId: objectIdSchema
    })
});

module.exports = {
    createOrgSchema,
    leaveOrgParamSchema,
    removeMemberParamSchema
};
