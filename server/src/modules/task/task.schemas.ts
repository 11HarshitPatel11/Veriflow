import { z } from 'zod';
import { TASK_PRIORITIES, TASK_STATUSES } from './task.model';
import { objectIdSchema } from '../project/project.schemas';

export const createTaskSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            title: z.string().trim().min(1).max(200),
            description: z.string().max(10000).optional(),
            status: z.enum(TASK_STATUSES).optional(),
            priority: z.enum(TASK_PRIORITIES).optional(),
            assigneeId: objectIdSchema.nullable().optional(),
            labels: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
            estimateHours: z.number().min(0).max(1000).optional(),
            dueDate: z.string().datetime().nullable().optional(),
            isDecision: z.boolean().optional(),
        })
        .strict(),
});

const taskListQueryShape = {
    status: z.enum(TASK_STATUSES).optional(),
    assigneeId: objectIdSchema.optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    label: z.string().trim().min(1).max(40).optional(),
    isBlocked: z.enum(['true', 'false']).optional(),
    isGated: z.enum(['true', 'false']).optional(),
    healthBelow: z.coerce.number().int().min(0).max(100).optional(),
    dueBefore: z.string().datetime().optional(),
    q: z.string().trim().min(1).max(200).optional(),
    sort: z.enum(['order', 'dueDate']).optional(),
    isDecision: z.enum(['true', 'false']).optional(),
    updatedAfter: z.string().datetime().optional(),
    cursor: z.string().min(1).max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
};

export const listTasksSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    body: z.object({}).strict().optional(),
    query: z.object(taskListQueryShape).strict(),
});

export const listOrgTasksSchema = z.object({
    params: z.object({}).strict().optional(),
    body: z.object({}).strict().optional(),
    query: z.object(taskListQueryShape).strict(),
});

export const taskIdParamSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    query: z.object({}).strict().optional(),
    body: z.object({}).strict().optional(),
});

export const updateTaskSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            title: z.string().trim().min(1).max(200).optional(),
            description: z.string().max(10000).optional(),
            priority: z.enum(TASK_PRIORITIES).optional(),
            assigneeId: objectIdSchema.nullable().optional(),
            labels: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
            estimateHours: z.number().min(0).max(1000).optional(),
            dueDate: z.string().datetime().nullable().optional(),
            isDecision: z.boolean().optional(),
        })
        .strict(),
});

export const moveTaskSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            toStatus: z.enum(TASK_STATUSES),
            beforeId: objectIdSchema.nullable().optional(),
            afterId: objectIdSchema.nullable().optional(),
            expectedVersion: z.number().int().min(1),
        })
        .strict(),
});

export const addBlockerSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            blockerId: objectIdSchema,
        })
        .strict(),
});

export const removeBlockerSchema = z.object({
    params: z
        .object({
            id: objectIdSchema,
            blockerId: objectIdSchema,
        })
        .strict(),
    query: z.object({}).strict().optional(),
    body: z.object({}).strict().optional(),
});

export const createTaskCommentSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            message: z.string().trim().min(1).max(1000),
            isDecision: z.boolean().optional(),
        })
        .strict(),
});

export const listTaskCommentsSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    body: z.object({}).strict().optional(),
    query: z
        .object({
            page: z.coerce.number().int().min(1).optional(),
            limit: z.coerce.number().int().min(1).max(100).optional(),
        })
        .strict(),
});

export const updateTaskCommentSchema = z.object({
    params: z
        .object({
            id: objectIdSchema,
            commentId: objectIdSchema,
        })
        .strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            message: z.string().trim().min(1).max(1000).optional(),
            isDecision: z.boolean().optional(),
        })
        .strict()
        .refine((b) => b.message !== undefined || b.isDecision !== undefined, {
            message: 'At least message or isDecision is required',
        }),
});

export const taskCommentIdParamSchema = z.object({
    params: z
        .object({
            id: objectIdSchema,
            commentId: objectIdSchema,
        })
        .strict(),
    query: z.object({}).strict().optional(),
    body: z.object({}).strict().optional(),
});

export const addGateSchema = z.object({
    params: z.object({ id: objectIdSchema }).strict(),
    query: z.object({}).strict().optional(),
    body: z
        .object({
            workflowId: objectIdSchema,
        })
        .strict(),
});
