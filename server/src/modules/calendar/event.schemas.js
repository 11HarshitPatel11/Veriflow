const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const createEventSchema = z.object({
    body: z.object({
        title: z.string().trim().min(1, 'Title is required').max(200),
        description: z.string().trim().max(2000).optional(),
        startTime: z.string().min(1).max(100).optional(),
        endTime: z.string().min(1).max(100).optional(),
        start: z.string().min(1).max(100).optional(),
        end: z.string().min(1).max(100).optional(),
        allDay: z.boolean().optional(),
        location: z.string().trim().max(200).optional(),
        meetingLink: z.string().trim().max(1000).optional().nullable(),
        visibility: z.string().max(50).optional(),
        timezone: z.string().max(100).optional(),
        recurrence: z.any().optional(),
        reminders: z.any().optional(),
        attendees: z.array(z.any()).optional(),
        type: z.string().max(50).optional()
    }).strict().refine(data => data.startTime || data.start, {
        message: 'Start time is required'
    }).refine(data => data.endTime || data.end, {
        message: 'End time is required'
    })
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
