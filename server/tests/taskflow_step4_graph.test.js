const { wouldCreateCycle, analyzeBlockerGraph } = require('../dist/modules/task/graph');

describe('TaskFlow STEP 4: Pure Blocker Graph & Cycle Detection', () => {
    test('detects self-dependency and direct/transitive cycles via DFS', () => {
        // Edges: A blocks B (B.blockedBy = [A]), B blocks C (C.blockedBy = [B])
        const tasks = [
            { id: 'A', number: 1, title: 'A', status: 'todo', priority: 'high', estimateHours: 2, blockedBy: [] },
            { id: 'B', number: 2, title: 'B', status: 'todo', priority: 'medium', estimateHours: 4, blockedBy: ['A'] },
            { id: 'C', number: 3, title: 'C', status: 'backlog', priority: 'low', estimateHours: 6, blockedBy: ['B'] },
            { id: 'D', number: 4, title: 'D', status: 'todo', priority: 'none', estimateHours: 1, blockedBy: [] },
        ];

        // Self dependency A blockedBy A -> cycle
        expect(wouldCreateCycle(tasks, 'A', 'A')).toBe(true);
        // Direct cycle: A blockedBy B (when B is blockedBy A) -> cycle
        expect(wouldCreateCycle(tasks, 'A', 'B')).toBe(true);
        // Transitive cycle: A blockedBy C (C -> B -> A) -> cycle
        expect(wouldCreateCycle(tasks, 'A', 'C')).toBe(true);
        // Safe edge: A blockedBy D -> no cycle
        expect(wouldCreateCycle(tasks, 'A', 'D')).toBe(false);
    });

    test('computes root causes, chain impact, and avoids double counting diamond dependencies', () => {
        // Diamond: R (root, 2h) blocks X (4h) and Y (6h); both X and Y block Z (8h).
        // Total impacted downstream open tasks from R = 3 (X, Y, Z)
        // Total estimated delay across R's impacted chain = 4 + 6 + 8 = 18h (or including R? Wait: impacted downstream tasks X+Y+Z = 18h)
        const tasks = [
            { id: 'R', number: 1, title: 'Root', status: 'in_progress', priority: 'urgent', estimateHours: 2, blockedBy: [] },
            { id: 'X', number: 2, title: 'Left', status: 'todo', priority: 'high', estimateHours: 4, blockedBy: ['R'] },
            { id: 'Y', number: 3, title: 'Right', status: 'todo', priority: 'high', estimateHours: 6, blockedBy: ['R'] },
            { id: 'Z', number: 4, title: 'Join', status: 'backlog', priority: 'medium', estimateHours: 8, blockedBy: ['X', 'Y'] },
            { id: 'DONE', number: 5, title: 'Finished', status: 'done', priority: 'low', estimateHours: 5, blockedBy: [] },
            { id: 'UNBLOCKED', number: 6, title: 'Free', status: 'todo', priority: 'low', estimateHours: 3, blockedBy: ['DONE'] },
        ];

        const graph = analyzeBlockerGraph(tasks);
        expect(graph.rootCauses.map((r) => r.id)).toEqual(['R']);
        expect(graph.chains.length).toBe(1);
        expect(graph.chains[0].rootCauseId).toBe('R');
        expect(graph.chains[0].impactedCount).toBe(3); // X, Y, Z counted once
        expect(graph.chains[0].totalEstimatedDelayHours).toBe(18);
        expect(graph.nodes.find((n) => n.id === 'UNBLOCKED').isBlocked).toBe(false);
        expect(graph.nodes.find((n) => n.id === 'Z').isBlocked).toBe(true);
    });

    test('500-node DAG analysis and cycle check runs in < 50ms', () => {
        const tasks = [];
        for (let i = 0; i < 500; i++) {
            const blockedBy = i > 0 ? [String(i - 1)] : [];
            if (i > 10 && i % 5 === 0) blockedBy.push(String(i - 5));
            tasks.push({
                id: String(i),
                number: i + 1,
                title: `Task ${i}`,
                status: i === 0 ? 'in_progress' : 'todo',
                priority: 'medium',
                estimateHours: 2,
                blockedBy,
            });
        }

        const t0 = performance.now();
        const cycle = wouldCreateCycle(tasks, '0', '499');
        const graph = analyzeBlockerGraph(tasks);
        const elapsed = performance.now() - t0;

        console.log(`[Graph Perf] 500-node cycle+analysis elapsed: ${elapsed.toFixed(2)}ms`);
        expect(cycle).toBe(true);
        expect(graph.nodes.length).toBe(500);
        expect(graph.rootCauses.length).toBe(1);
        expect(graph.chains[0].impactedCount).toBe(499);
        expect(elapsed).toBeLessThan(50);
    });
});
