const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const createCommentSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    body: z.object({
        message: z.string().trim().min(1, 'Comment text is required').max(3000)
    }).strict()
});

const getCommentsSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    query: z.object({
        page: z.string().regex(/^\d+$/).optional(),
        limit: z.string().regex(/^\d+$/).optional()
    }).optional()
});

const editCommentSchema = z.object({
    params: z.object({
        id: objectIdSchema.optional(),
        commentId: objectIdSchema
    }),
    body: z.object({
        message: z.string().trim().min(1, 'Comment text is required').max(3000)
    }).strict()
});

const deleteCommentSchema = z.object({
    params: z.object({
        id: objectIdSchema.optional(),
        commentId: objectIdSchema
    })
});

module.exports = {
    createCommentSchema,
    getCommentsSchema,
    editCommentSchema,
    deleteCommentSchema
};
