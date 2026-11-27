const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

// Leniency explanation: optional metadata fields (description, location, recurrence) allow lightweight calendar bookings without full details
const createEventSchema = z.object({
    body: z.object({
        title: z.string().trim().min(1, 'Title is required').max(200),
        description: z.string().trim().max(2000).optional(),
        startTime: z.string().min(1, 'startTime is required').max(100),
        endTime: z.string().min(1, 'endTime is required').max(100),
        allDay: z.boolean().optional(),
        location: z.string().trim().max(200).optional(),
        meetingLink: z.string().trim().max(1000).optional().nullable(),
        visibility: z.string().max(50).optional(),
        timezone: z.string().max(100).optional(),
        recurrence: z.any().optional(),
        reminders: z.any().optional(),
        attendees: z.array(z.any()).optional(),
        type: z.string().max(50).optional()
    }).strict()
});

// Leniency explanation: query date bounds are optional so clients can retrieve all upcoming events if no date range is selected
const getEventsSchema = z.object({
    query: z.object({
        startTime: z.string().max(100).optional(),
        endTime: z.string().max(100).optional()
    }).optional()
});

// Leniency explanation: status accepts standard string to allow workflow-specific scheduling states (scheduled, cancelled, completed)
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
