const { generateKeyBetween } = require('../dist/modules/task/ordering');

function assertStrictAscendingUnique(keys) {
    for (let i = 1; i < keys.length; i++) {
        if (!(keys[i - 1] < keys[i])) {
            throw new Error(`Order violation at ${i}: "${keys[i - 1]}" !< "${keys[i]}"`);
        }
    }
    const set = new Set(keys);
    if (set.size !== keys.length) {
        throw new Error(`Duplicate keys found: ${keys.length} vs ${set.size}`);
    }
}

// Deterministic PRNG (Mulberry32) so stress test is reproducible
function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
        s += 0x6D2B79F5;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

describe('QA STEP 4: Fractional Ordering Stress Test', () => {
    test('1000 random insert/move operations maintain strict ascending unique order', () => {
        const rng = makeRng(20261203);
        const keys = [generateKeyBetween(null, null)];
        let maxLen = keys[0].length;

        for (let step = 0; step < 1000; step++) {
            const doMove = keys.length > 2 && rng() < 0.4;
            if (doMove) {
                const fromIdx = Math.floor(rng() * keys.length);
                keys.splice(fromIdx, 1);
            }

            const insertPos = Math.floor(rng() * (keys.length + 1));
            const lower = insertPos === 0 ? null : keys[insertPos - 1];
            const upper = insertPos === keys.length ? null : keys[insertPos];
            const k = generateKeyBetween(lower, upper);
            keys.splice(insertPos, 0, k);
            if (k.length > maxLen) maxLen = k.length;

            assertStrictAscendingUnique(keys);
        }

        console.log(`[Ordering Stress] 1000 random ops: final count=${keys.length}, maxKeyLen=${maxLen}`);
        expect(keys.length).toBeGreaterThan(500);
    });

    test('200 inserts at the same spot and 200 appends maintain strict ascending order and report max key length', () => {
        // 200 inserts at the same spot (index 1 between a and b)
        const sameSpot = [generateKeyBetween(null, null)];
        sameSpot.push(generateKeyBetween(sameSpot[0], null));
        let maxSameSpotLen = 0;

        for (let i = 0; i < 200; i++) {
            const k = generateKeyBetween(sameSpot[0], sameSpot[1]);
            sameSpot.splice(1, 0, k);
            if (k.length > maxSameSpotLen) maxSameSpotLen = k.length;
            assertStrictAscendingUnique(sameSpot);
        }

        // 200 appends at the end
        const appended = [generateKeyBetween(null, null)];
        let maxAppendLen = appended[0].length;
        for (let i = 0; i < 200; i++) {
            const k = generateKeyBetween(appended[appended.length - 1], null);
            appended.push(k);
            if (k.length > maxAppendLen) maxAppendLen = k.length;
            assertStrictAscendingUnique(appended);
        }

        console.log(`[Ordering Stress] 200 same-spot maxKeyLen=${maxSameSpotLen}, 200 appends maxKeyLen=${maxAppendLen}`);
        expect(sameSpot).toHaveLength(202);
        expect(appended).toHaveLength(201);
    });
});
