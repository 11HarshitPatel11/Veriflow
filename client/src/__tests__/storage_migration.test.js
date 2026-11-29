import { describe, it, expect, beforeEach } from 'vitest';
import { migrateLegacyStorage } from '../utils/storageMigration';

describe('Client Storage Migration (orbit -> veriflow)', () => {
    let mockStorage;

    beforeEach(() => {
        const store = {};
        mockStorage = {
            getItem: (key) => store[key] !== undefined ? store[key] : null,
            setItem: (key, val) => { store[key] = String(val); },
            removeItem: (key) => { delete store[key]; },
            clear: () => { Object.keys(store).forEach(k => delete store[k]); },
            key: (idx) => Object.keys(store)[idx] || null,
            get length() { return Object.keys(store).length; },
            _dump: () => ({ ...store })
        };
    });

    it('migrates legacy keys containing orbit to veriflow, copies values, and deletes old keys once', () => {
        mockStorage.setItem('orbit_last_org', 'org_12345');
        mockStorage.setItem('orbit_theme', 'dark');
        mockStorage.setItem('unrelated_key', 'stay_same');

        const result = migrateLegacyStorage(mockStorage);

        expect(result.migratedCount).toBe(2);
        expect(mockStorage.getItem('veriflow_last_org')).toBe('org_12345');
        expect(mockStorage.getItem('veriflow_theme')).toBe('dark');
        expect(mockStorage.getItem('unrelated_key')).toBe('stay_same');

        // Old keys must be deleted
        expect(mockStorage.getItem('orbit_last_org')).toBeNull();
        expect(mockStorage.getItem('orbit_theme')).toBeNull();
    });

    it('synchronizes orgId preference if legacy key was orbit_orgId or orbit_last_org', () => {
        mockStorage.setItem('orbit_orgId', 'org_active_999');

        const result = migrateLegacyStorage(mockStorage);

        expect(result.migratedCount).toBe(1);
        expect(mockStorage.getItem('veriflow_orgId')).toBe('org_active_999');
        expect(mockStorage.getItem('orgId')).toBe('org_active_999');
        expect(mockStorage.getItem('orbit_orgId')).toBeNull();
    });

    it('is idempotent when run multiple times on already-migrated storage', () => {
        mockStorage.setItem('orbit_preference', 'high_density');

        const firstRun = migrateLegacyStorage(mockStorage);
        expect(firstRun.migratedCount).toBe(1);
        expect(mockStorage.getItem('veriflow_preference')).toBe('high_density');
        expect(mockStorage.getItem('orbit_preference')).toBeNull();

        const secondRun = migrateLegacyStorage(mockStorage);
        expect(secondRun.migratedCount).toBe(0);
        expect(mockStorage.getItem('veriflow_preference')).toBe('high_density');
    });

    it('handles empty storage gracefully without errors', () => {
        const result = migrateLegacyStorage(mockStorage);
        expect(result.migratedCount).toBe(0);
        expect(result.migratedKeys).toEqual([]);
    });
});
