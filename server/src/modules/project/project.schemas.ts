import { z } from 'zod';

export const objectIdSchema = z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId format');

export const createProjectSchema = z.object({
    body: z
        .object({
            key: z
                .string()
                .trim()
                .regex(/^[A-Z]{2,5}$/, 'Project key must be 2-5 uppercase letters'),
            name: z.string().trim().min(1).max(120),
            description: z.string().max(2000).optional(),
            leadId: objectIdSchema.optional(),
        })
        .strict(),
    query: z.object({}).strict().optional(),
    params: z.object({}).strict().optional(),
});

export const listProjectsSchema = z.object({
    body: z.object({}).strict().optional(),
    query: z
        .object({
            status: z.enum(['active', 'archived']).optional(),
        })
        .strict(),
    params: z.object({}).strict().optional(),
});

export const projectIdParamSchema = z.object({
    body: z.object({}).strict().optional(),
    query: z.object({}).strict().optional(),
    params: z
        .object({
            id: objectIdSchema,
        })
        .strict(),
});

export const updateProjectSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(1).max(120).optional(),
            description: z.string().max(2000).optional(),
            leadId: objectIdSchema.nullable().optional(),
        })
        .strict(),
    query: z.object({}).strict().optional(),
    params: z
        .object({
            id: objectIdSchema,
        })
        .strict(),
});
