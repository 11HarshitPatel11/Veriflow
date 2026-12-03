import { Request } from 'express';

export type UserRole = 'ADMIN' | 'MANAGER' | 'HR' | 'FINANCE' | 'EMPLOYEE';

export interface TenantContext {
    orgId: string;
    userRole: UserRole | string;
}

/**
 * TenantRequest: Strongly-typed request interface for tenant-guarded route handlers.
 * Guarantees that `req.orgId` and `req.userRole` are populated and non-empty.
 */
export interface TenantRequest extends Request, TenantContext {
    orgId: string;
    userRole: UserRole | string;
    id?: string; // Correlated request ID
    user?: {
        _id: string;
        name: string;
        email: string;
        organizations: Array<{
            orgId: string | { _id: string; name?: string };
            role: string;
            capacityHours?: number;
        }>;
        isActive: boolean;
        delegatedTo?: string | null;
        delegationActive?: boolean;
    };
}

/**
 * Type guard to check if an express Request has been passed through tenantGuard.
 */
export function isTenantRequest(req: Request): req is TenantRequest {
    const candidate = req as unknown as Partial<TenantContext>;
    return (
        typeof candidate.orgId === 'string' &&
        candidate.orgId.length > 0 &&
        typeof candidate.userRole === 'string' &&
        candidate.userRole.length > 0
    );
}

/**
 * Helper to safely extract tenant context or throw a type error if unauthenticated.
 */
export function requireTenantContext(req: Request): TenantContext {
    if (!isTenantRequest(req)) {
        throw new Error('Tenant context missing: ensure tenantGuard middleware is mounted before this handler');
    }
    return {
        orgId: req.orgId,
        userRole: req.userRole
    };
}
