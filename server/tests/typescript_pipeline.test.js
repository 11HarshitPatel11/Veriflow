const { typedConfig } = require('../dist/config/typedConfig');
const { isTenantRequest, requireTenantContext } = require('../dist/types/tenantRequest');

describe('TypeScript Pipeline & Proof Modules (Step 5)', () => {
    test('typedConfig accessor returns strongly-typed configuration', () => {
        expect(typedConfig).toBeDefined();
        expect(typeof typedConfig.get('env')).toBe('string');
        expect(typeof typedConfig.get('port')).toBe('number');
        expect(typeof typedConfig.emailDriver).toBe('string');
        expect(typeof typedConfig.isProduction).toBe('boolean');
    });

    test('isTenantRequest type guard validates tenant context correctly', () => {
        const validReq = {
            orgId: '655000000000000000000001',
            userRole: 'ADMIN'
        };
        expect(isTenantRequest(validReq)).toBe(true);

        const missingRole = {
            orgId: '655000000000000000000001'
        };
        expect(isTenantRequest(missingRole)).toBe(false);

        const missingOrg = {
            userRole: 'ADMIN'
        };
        expect(isTenantRequest(missingOrg)).toBe(false);

        const emptyReq = {};
        expect(isTenantRequest(emptyReq)).toBe(false);
    });

    test('requireTenantContext extracts context or throws if missing', () => {
        const validReq = {
            orgId: '655000000000000000000002',
            userRole: 'MANAGER'
        };
        const ctx = requireTenantContext(validReq);
        expect(ctx.orgId).toBe('655000000000000000000002');
        expect(ctx.userRole).toBe('MANAGER');

        const invalidReq = { orgId: '655000000000000000000002' };
        expect(() => requireTenantContext(invalidReq)).toThrow(/Tenant context missing/);
    });

    test('TypeScript source files compile cleanly with zero errors', () => {
        const { execSync } = require('child_process');
        const path = require('path');
        expect(() => {
            execSync('npx tsc --noEmit', { cwd: path.join(__dirname, '..') });
        }).not.toThrow();
    });
});
