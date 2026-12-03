const { generateKeyBetween } = require('../dist/modules/task/ordering');

describe('TaskFlow STEP 2: Fractional Ordering', () => {
    test('generates initial key when both bounds are null', () => {
        const k = generateKeyBetween(null, null);
        expect(typeof k).toBe('string');
        expect(k.length).toBeGreaterThan(0);
    });

    test('inserts at start, end, and between two keys preserving strict ASCII order', () => {
        const k1 = generateKeyBetween(null, null);
        const kEnd = generateKeyBetween(k1, null);
        const kStart = generateKeyBetween(null, k1);
        const kBetween = generateKeyBetween(kStart, k1);
        const kBetween2 = generateKeyBetween(k1, kEnd);

        expect(kStart < k1).toBe(true);
        expect(kStart < kBetween).toBe(true);
        expect(kBetween < k1).toBe(true);
        expect(k1 < kBetween2).toBe(true);
        expect(kBetween2 < kEnd).toBe(true);
    });

    test('throws if lower bound >= upper bound', () => {
        expect(() => generateKeyBetween('b0', 'a0')).toThrow();
        expect(() => generateKeyBetween('a0', 'a0')).toThrow();
    });

    test('200 consecutive inserts between the same two items stay strictly ordered and keys stay compact', () => {
        const left = 'a0';
        let right = 'a1';
        const keys = [left, right];

        for (let i = 0; i < 200; i++) {
            const next = generateKeyBetween(left, right);
            expect(left < next).toBe(true);
            expect(next < right).toBe(true);
            keys.push(next);
            right = next; // Always squeeze at the left boundary (worst case)
        }

        const sorted = [...keys].sort();
        expect(keys.length).toBe(202);
        expect(new Set(keys).size).toBe(202);
        // Every generated key strictly less than previous right
        expect(sorted[0]).toBe(left);
        expect(sorted[sorted.length - 1]).toBe('a1');
        // Worst-case 200 halvings in base-62 is ~35-45 chars, never O(N)=200 chars
        const maxLen = Math.max(...keys.map((k) => k.length));
        expect(maxLen).toBeLessThan(60);
    });
});
