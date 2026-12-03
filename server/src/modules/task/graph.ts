import { TaskPriority, TaskStatus } from './task.model';

export interface GraphTaskInput {
    id: string;
    number: number;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    estimateHours: number;
    blockedBy: string[];
    createdAt?: Date | string;
}

export interface GraphNode {
    id: string;
    number: number;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    estimateHours: number;
    isBlocked: boolean;
    isRootCause: boolean;
}

export interface GraphEdge {
    from: string; // blockerId
    to: string; // blockedTaskId
}

export interface GraphChain {
    rootCauseId: string;
    impactedCount: number;
    totalEstimatedDelayHours: number;
    impactedTaskIds: string[];
}

export interface BlockerGraphResult {
    nodes: GraphNode[];
    edges: GraphEdge[];
    rootCauses: GraphNode[];
    chains: GraphChain[];
}

export function isTaskClosed(status: TaskStatus): boolean {
    return status === 'done' || status === 'canceled';
}

/**
 * Computes `isBlocked` and `blockedForHours` for a task given its blocker docs.
 */
export function computeBlockMetrics(
    blockers: Array<{ status: TaskStatus; createdAt?: Date | string }>,
    nowMs: number = Date.now()
): { isBlocked: boolean; blockedForHours: number } {
    const openBlockers = blockers.filter((b) => !isTaskClosed(b.status));
    if (openBlockers.length === 0) {
        return { isBlocked: false, blockedForHours: 0 };
    }
    const timestamps = openBlockers
        .map((b) => (b.createdAt ? new Date(b.createdAt).getTime() : nowMs))
        .filter((t) => Number.isFinite(t));
    const earliest = timestamps.length > 0 ? Math.min(...timestamps) : nowMs;
    const hours = Math.max(0, Number(((nowMs - earliest) / 3_600_000).toFixed(2)));
    return { isBlocked: true, blockedForHours: hours };
}

/**
 * Pure DFS cycle detector.
 * Adding `blockerId` to `taskId.blockedBy` creates edge `blockerId -> taskId`.
 * A cycle exists if `taskId === blockerId` OR `blockerId` is transitively blocked by `taskId`
 * (i.e., walking `blockedBy` from `blockerId` reaches `taskId`).
 */
export function wouldCreateCycle(
    tasks: ReadonlyArray<Pick<GraphTaskInput, 'id' | 'blockedBy'>>,
    taskId: string,
    blockerId: string
): boolean {
    if (taskId === blockerId) return true;

    const blockedByMap = new Map<string, string[]>();
    for (const t of tasks) {
        blockedByMap.set(t.id, t.blockedBy || []);
    }

    const visited = new Set<string>();
    const stack: string[] = [blockerId];

    while (stack.length > 0) {
        const current = stack.pop()!;
        if (current === taskId) return true;
        if (visited.has(current)) continue;
        visited.add(current);

        const parents = blockedByMap.get(current) || [];
        for (const p of parents) {
            if (!visited.has(p)) {
                stack.push(p);
            }
        }
    }

    return false;
}

/**
 * Analyzes a project's blocker DAG:
 * - nodes, edges (from blocker -> blocked)
 * - rootCauses: open tasks that block >= 1 open task and are not themselves blocked
 * - chains: per-rootCause reachable open tasks (deduplicated for diamonds) & total estimated delay
 */
export function analyzeBlockerGraph(tasks: ReadonlyArray<GraphTaskInput>): BlockerGraphResult {
    const taskMap = new Map<string, GraphTaskInput>();
    for (const t of tasks) {
        taskMap.set(t.id, t);
    }

    const edges: GraphEdge[] = [];
    const blocksAdj = new Map<string, string[]>(); // blockerId -> blockedTaskIds

    for (const t of tasks) {
        for (const blockerId of t.blockedBy || []) {
            if (taskMap.has(blockerId)) {
                edges.push({ from: blockerId, to: t.id });
                const list = blocksAdj.get(blockerId);
                if (list) list.push(t.id);
                else blocksAdj.set(blockerId, [t.id]);
            }
        }
    }

    const isBlockedMap = new Map<string, boolean>();
    for (const t of tasks) {
        const hasOpenBlocker = (t.blockedBy || []).some((bid) => {
            const blocker = taskMap.get(bid);
            return blocker ? !isTaskClosed(blocker.status) : false;
        });
        isBlockedMap.set(t.id, hasOpenBlocker);
    }

    const nodes: GraphNode[] = tasks.map((t) => {
        const isBlocked = isBlockedMap.get(t.id) || false;
        const blocksOpenTask = (blocksAdj.get(t.id) || []).some((targetId) => {
            const target = taskMap.get(targetId);
            return target ? !isTaskClosed(target.status) : false;
        });
        const isRootCause = !isTaskClosed(t.status) && !isBlocked && blocksOpenTask;
        return {
            id: t.id,
            number: t.number,
            title: t.title,
            status: t.status,
            priority: t.priority,
            estimateHours: t.estimateHours || 0,
            isBlocked,
            isRootCause,
        };
    });

    const rootCauses = nodes.filter((n) => n.isRootCause);
    const chains: GraphChain[] = [];

    for (const root of rootCauses) {
        const visited = new Set<string>();
        const stack = [...(blocksAdj.get(root.id) || [])];
        let totalEstimatedDelayHours = 0;

        while (stack.length > 0) {
            const currId = stack.pop()!;
            if (visited.has(currId)) continue;
            const currTask = taskMap.get(currId);
            if (!currTask || isTaskClosed(currTask.status)) continue;

            visited.add(currId);
            totalEstimatedDelayHours += currTask.estimateHours || 0;

            const downstream = blocksAdj.get(currId) || [];
            for (const nextId of downstream) {
                if (!visited.has(nextId)) {
                    stack.push(nextId);
                }
            }
        }

        chains.push({
            rootCauseId: root.id,
            impactedCount: visited.size,
            totalEstimatedDelayHours,
            impactedTaskIds: Array.from(visited),
        });
    }

    return { nodes, edges, rootCauses, chains };
}
