const { z } = require('zod');

const getAuditLogsSchema = z.object({
    query: z.object({
        page: z.string().regex(/^\d+$/).optional(),
        limit: z.string().regex(/^\d+$/).optional(),
        entityType: z.string().max(50).optional(),
        action: z.string().max(50).optional(),
        startDate: z.string().max(50).optional(),
        endDate: z.string().max(50).optional()
    }).optional()
});

module.exports = {
    getAuditLogsSchema
};
