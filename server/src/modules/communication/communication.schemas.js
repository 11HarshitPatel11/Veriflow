const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

// Announcements
// Leniency explanation: priority is optional and defaults to 'normal' in controller/model if omitted
const createAnnouncementSchema = z.object({
    body: z.object({
        title: z.string().trim().min(1, 'Title is required').max(200),
        content: z.string().trim().min(1, 'Content is required').max(10000),
        priority: z.enum(['normal', 'important', 'urgent']).optional()
    }).strict()
});

// Channels
// Leniency explanation: description and type are optional; channel defaults to 'public' if type is not specified
const createChannelSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1, 'Channel name is required').max(100),
        description: z.string().trim().max(500).optional(),
        type: z.enum(['public', 'private']).optional()
    }).strict()
});

const channelIdParamSchema = z.object({
    params: z.object({
        channelId: objectIdSchema
    })
});

const sendChannelMessageSchema = z.object({
    params: z.object({
        channelId: objectIdSchema
    }),
    body: z.object({
        content: z.string().trim().min(1, 'Message content is required').max(5000),
        attachments: z.array(z.string().max(1000)).optional()
    }).strict()
});

const getChannelMessagesSchema = z.object({
    params: z.object({
        channelId: objectIdSchema
    }),
    query: z.object({
        page: z.string().regex(/^\d+$/).optional(),
        limit: z.string().regex(/^\d+$/).optional()
    }).optional()
});

// DM
const getOrCreateConversationSchema = z.object({
    params: z.object({
        userId: objectIdSchema
    })
});

const conversationIdParamSchema = z.object({
    params: z.object({
        conversationId: objectIdSchema
    })
});

const sendDirectMessageSchema = z.object({
    params: z.object({
        conversationId: objectIdSchema
    }),
    body: z.object({
        content: z.string().trim().min(1, 'Message content is required').max(5000),
        attachments: z.array(z.string().max(1000)).optional()
    }).strict()
});

const getDirectMessagesSchema = z.object({
    params: z.object({
        conversationId: objectIdSchema
    }),
    query: z.object({
        page: z.string().regex(/^\d+$/).optional(),
        limit: z.string().regex(/^\d+$/).optional()
    }).optional()
});

module.exports = {
    createAnnouncementSchema,
    createChannelSchema,
    channelIdParamSchema,
    sendChannelMessageSchema,
    getChannelMessagesSchema,
    getOrCreateConversationSchema,
    conversationIdParamSchema,
    sendDirectMessageSchema,
    getDirectMessagesSchema
};
