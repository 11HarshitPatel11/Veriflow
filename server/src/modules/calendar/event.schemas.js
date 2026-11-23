const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const createEventSchema = z.object({
    body: z.object({
        title: z.string().trim().min(1, 'Title is required').max(200),
        description: z.string().trim().max(2000).optional(),
        start: z.string().min(1, 'Start date is required').max(100),
        end: z.string().min(1, 'End date is required').max(100),
        allDay: z.boolean().optional(),
        location: z.string().trim().max(200).optional(),
        attendees: z.array(z.string().max(100)).optional(),
        type: z.string().max(50).optional()
    }).strict()
});

const getEventsSchema = z.object({
    query: z.object({
        start: z.string().max(100).optional(),
        end: z.string().max(100).optional()
    }).optional()
});

const updateEventStatusSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    body: z.object({
        status: z.string().min(1).max(50)
    }).strict()
});

const deleteEventSchema = z.object({
    params: z.object({
        id: objectIdSchema
    })
});

module.exports = {
    createEventSchema,
    getEventsSchema,
    updateEventStatusSchema,
    deleteEventSchema
};
