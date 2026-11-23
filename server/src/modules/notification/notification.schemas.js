const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const getNotificationsSchema = z.object({
    query: z.object({
        page: z.string().regex(/^\d+$/).optional(),
        limit: z.string().regex(/^\d+$/).optional(),
        unreadOnly: z.string().max(10).optional()
    }).optional()
});

const markAsReadSchema = z.object({
    params: z.object({
        id: objectIdSchema
    })
});

module.exports = {
    getNotificationsSchema,
    markAsReadSchema
};
