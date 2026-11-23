const { z } = require('zod');
const { objectIdSchema } = require('../../utils/validators');

const createWorkflowSchema = z.object({
    body: z.object({
        type: z.enum(['APPROVAL', 'INCIDENT']),
        title: z.string().trim().min(1, 'Title is required').max(200),
        description: z.string().trim().min(1, 'Description is required').max(5000),
        metadata: z.record(z.any()).optional(),
        assignedTo: objectIdSchema.optional(),
        approvalSteps: z.array(z.object({
            level: z.number().int().positive(),
            role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'])
        }).strict()).optional()
    }).strict()
});

const getWorkflowsSchema = z.object({
    query: z.object({
        type: z.enum(['APPROVAL', 'INCIDENT']).optional(),
        status: z.string().max(50).optional(),
        myRequests: z.string().max(10).optional(),
        assignedToMe: z.string().max(10).optional()
    }).optional()
});

const getWorkflowByIdSchema = z.object({
    params: z.object({
        id: objectIdSchema
    })
});

const updateStatusSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    body: z.object({
        status: z.string().min(1).max(50),
        comment: z.string().max(2000).optional()
    }).strict()
});

const approveStepSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    body: z.object({
        level: z.number().int().positive(),
        action: z.enum(['APPROVE', 'REJECT']),
        comment: z.string().max(2000).optional()
    }).strict()
});

const emailActionSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    query: z.object({
        token: z.string().min(1).max(1024)
    })
});

const emailActionConfirmSchema = z.object({
    params: z.object({
        id: objectIdSchema
    }),
    body: z.object({
        token: z.string().min(1).max(1024),
        comment: z.string().max(2000).optional()
    }).strict()
});

module.exports = {
    createWorkflowSchema,
    getWorkflowsSchema,
    getWorkflowByIdSchema,
    updateStatusSchema,
    approveStepSchema,
    emailActionSchema,
    emailActionConfirmSchema
};
