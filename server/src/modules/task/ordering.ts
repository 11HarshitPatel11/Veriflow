const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = DIGITS.length; // 62
const MID_CHAR = DIGITS[Math.floor(BASE / 2)]; // 'V'

function validateOrderKey(key: string): void {
    if (!key || typeof key !== 'string') {
        throw new Error('Order key must be a non-empty string');
    }
    for (let i = 0; i < key.length; i++) {
        if (DIGITS.indexOf(key[i]) === -1) {
            throw new Error(`Invalid character "${key[i]}" in order key`);
        }
    }
    if (key.endsWith('0') && key.length > 2) {
        // Trailing zeros after fractional midpoint are avoided by construction
    }
}

function midpoint(a: string, b: string | null): string {
    if (b !== null && a >= b) {
        throw new Error(`Lower bound "${a}" must be strictly less than upper bound "${b}"`);
    }

    let prefix = '';
    for (let i = 0; ; i++) {
        const digitA = i < a.length ? DIGITS.indexOf(a[i]) : 0;
        const digitB = b !== null && i < b.length ? DIGITS.indexOf(b[i]) : BASE;

        if (digitA === digitB) {
            prefix += i < a.length ? a[i] : '0';
            continue;
        }

        if (digitB - digitA > 1) {
            const mid = Math.floor((digitA + digitB) / 2);
            return prefix + DIGITS[mid];
        }

        // digitB - digitA === 1: step into suffix below b by fixing a[i]
        const charA = i < a.length ? a[i] : '0';
        const restA = i + 1 < a.length ? a.slice(i + 1) : '';
        return prefix + charA + midpoint(restA, null);
    }
}

/**
 * Generates a compact lexicographical key strictly between `a` and `b`.
 * Pass `null`/`undefined` for `a` to insert at the start, `null`/`undefined` for `b`
 * to insert at the end, or both `null` for the initial key.
 */
export function generateKeyBetween(
    a?: string | null,
    b?: string | null
): string {
    const lower = a ?? null;
    const upper = b ?? null;

    if (lower !== null) validateOrderKey(lower);
    if (upper !== null) validateOrderKey(upper);

    if (lower === null && upper === null) {
        return `a${MID_CHAR}`;
    }

    if (lower === null && upper !== null) {
        return midpoint('', upper);
    }

    if (lower !== null && upper === null) {
        return midpoint(lower, null);
    }

    return midpoint(lower as string, upper as string);
}
