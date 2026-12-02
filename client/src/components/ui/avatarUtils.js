/**
 * Extracts 1-2 uppercase initials from a name.
 * @param {string} [name]
 * @returns {string}
 */
export function getInitials(name = '') {
    if (!name) return 'VF';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
}

/**
 * Deterministically maps a user ID (or string seed) to one of the 4 illustrated
 * default avatar variants (1..4).
 *
 * @param {string} [userId]
 * @returns {1 | 2 | 3 | 4}
 */
export function getDeterministicAvatarVariant(userId) {
    if (!userId) return 1;
    const str = String(userId);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return /** @type {1 | 2 | 3 | 4} */ ((hash % 4) + 1);
}
