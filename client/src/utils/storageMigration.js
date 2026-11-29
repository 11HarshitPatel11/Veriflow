/**
 * Migrates any legacy localStorage keys containing 'orbit' to 'veriflow'.
 * Reads the old key, writes the new key, and deletes the old key once.
 * 
 * @param {Storage} [storage=window.localStorage] - Storage instance for dependency injection in tests
 * @returns {{ migratedCount: number, migratedKeys: Array<{ from: string, to: string }> }}
 */
export function migrateLegacyStorage(storage = typeof window !== 'undefined' ? window.localStorage : null) {
    if (!storage) return { migratedCount: 0, migratedKeys: [] };

    const migratedKeys = [];
    try {
        const keysToMigrate = [];
        for (let i = 0; i < storage.length; i++) {
            const key = storage.key(i);
            if (key && /orbit/i.test(key)) {
                keysToMigrate.push(key);
            }
        }

        for (const oldKey of keysToMigrate) {
            const value = storage.getItem(oldKey);
            if (value !== null) {
                // Replace case-insensitively 'orbit' with 'veriflow'
                const newKey = oldKey.replace(/orbit/gi, (match) => {
                    return match === 'ORBIT' ? 'VERIFLOW' : match === 'Orbit' ? 'Veriflow' : 'veriflow';
                });

                storage.setItem(newKey, value);

                // If this was an org preference key, also ensure orgId is synchronized if not already set
                if (/orbit[_-]?(?:last[_-]?)?org(?:id)?$/i.test(oldKey) && !storage.getItem('orgId')) {
                    storage.setItem('orgId', value);
                }

                storage.removeItem(oldKey);
                migratedKeys.push({ from: oldKey, to: newKey });
            }
        }
    } catch (e) {
        console.warn('[StorageMigration] Error migrating legacy keys:', e.message);
    }

    return { migratedCount: migratedKeys.length, migratedKeys };
}

// Automatically invoke once at module load in browser environments
if (typeof window !== 'undefined' && window.localStorage) {
    migrateLegacyStorage(window.localStorage);
}
