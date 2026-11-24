const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const createRoleSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1, 'Role name is required').max(50),
        description: z.string().trim().max(500).optional(),
        permissions: z.array(z.any()).optional().default([])
    }).strict()
});

const updateRoleSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    body: z.object({
        name: z.string().trim().min(1).max(50).optional(),
        description: z.string().trim().max(500).optional(),
        permissions: z.array(z.any()).optional()
    }).strict()
});

const deleteRoleSchema = z.object({
    params: z.object({
        id: objectIdSchema
    })
});

module.exports = {
    createRoleSchema,
    updateRoleSchema,
    deleteRoleSchema
};
