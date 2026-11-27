import { describe, it, expect } from 'vitest';
import { z } from 'zod';

describe('Client Form Validation & Security Schemas', () => {
    const registerSchema = z
        .object({
            name: z.string().trim().min(2).max(60),
            email: z.string().trim().email(),
            password: z.string().min(10).max(128),
            confirmPassword: z.string().min(1),
        })
        .refine((data) => data.password === data.confirmPassword, {
            message: 'Passwords do not match',
            path: ['confirmPassword'],
        });

    const createOrgSchema = z.object({
        name: z.string().trim().min(2).max(64),
        slug: z
            .string()
            .trim()
            .min(2)
            .max(32)
            .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    });

    it('rejects registration with short password (< 10 chars)', () => {
        const result = registerSchema.safeParse({
            name: 'Alice User',
            email: 'alice@example.com',
            password: 'short',
            confirmPassword: 'short',
        });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].path).toContain('password');
    });

    it('rejects registration when confirmPassword does not match password', () => {
        const result = registerSchema.safeParse({
            name: 'Alice User',
            email: 'alice@example.com',
            password: 'ValidPassword123!',
            confirmPassword: 'DifferentPassword123!',
        });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('Passwords do not match');
    });

    it('accepts valid registration input', () => {
        const result = registerSchema.safeParse({
            name: 'Alice User',
            email: 'alice@example.com',
            password: 'ValidPassword123!',
            confirmPassword: 'ValidPassword123!',
        });
        expect(result.success).toBe(true);
    });

    it('validates workspace slug format strictly (lowercase alphanumeric and hyphens)', () => {
        const valid = createOrgSchema.safeParse({
            name: 'Acme Global',
            slug: 'acme-global',
        });
        expect(valid.success).toBe(true);

        const invalidUppercase = createOrgSchema.safeParse({
            name: 'Acme Global',
            slug: 'Acme-Global',
        });
        expect(invalidUppercase.success).toBe(false);

        const invalidSymbols = createOrgSchema.safeParse({
            name: 'Acme Global',
            slug: 'acme_global!',
        });
        expect(invalidSymbols.success).toBe(false);
    });
});
