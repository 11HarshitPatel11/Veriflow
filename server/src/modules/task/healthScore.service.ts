import { Queue, Worker } from 'bullmq';
import { Task, TaskStatus } from './task.model';
import { enrichTasksWithBlockState } from './task.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const logger = require('../../utils/logger');

const HEALTH_QUEUE_NAME = 'task-health-scores';
const MS_PER_DAY = 86_400_000;

export interface HealthScoreTaskInput {
    status: TaskStatus;
    assigneeId?: unknown;
    dueDate?: Date | string | null;
    estimateHours?: number | null;
    updatedAt?: Date | string;
    isBlocked?: boolean;
    blockedForHours?: number;
}

export interface HealthScoreResult {
    score: number;
    reasons: string[];
}

export function computeTaskHealthScore(
    task: HealthScoreTaskInput,
    nowMs: number = Date.now()
): HealthScoreResult {
    let score = 100;
    const reasons: string[] = [];

    const updatedAtMs = task.updatedAt ? new Date(task.updatedAt).getTime() : nowMs;
    const daysSinceUpdate = (nowMs - updatedAtMs) / MS_PER_DAY;
    if (
        (task.status === 'in_progress' || task.status === 'in_review') &&
        daysSinceUpdate > 10
    ) {
        score -= 30;
        reasons.push(`No progress for ${Math.floor(daysSinceUpdate)} days`);
    }

    if (
        !task.assigneeId &&
        task.status !== 'backlog' &&
        task.status !== 'done' &&
        task.status !== 'canceled'
    ) {
        score -= 20;
        reasons.push('Unassigned active task');
    }

    if (
        task.dueDate &&
        new Date(task.dueDate).getTime() < nowMs &&
        task.status !== 'done' &&
        task.status !== 'canceled'
    ) {
        score -= 25;
        reasons.push('Past due date');
    }

    if (task.isBlocked && (task.blockedForHours ?? 0) > 72) {
        score -= 20;
        reasons.push(`Blocked for ${Math.round(task.blockedForHours ?? 0)}h (>72h)`);
    }

    if (task.status === 'in_progress' && (!task.estimateHours || task.estimateHours <= 0)) {
        score -= 10;
        reasons.push('In progress without estimate');
    }

    return {
        score: Math.max(0, score),
        reasons,
    };
}

export interface NightlyHealthScoreSummary {
    orgsProcessed: number;
    tasksUpdated: number;
    durationMs: number;
}

export async function processNightlyHealthScores(
    nowMs: number = Date.now()
): Promise<NightlyHealthScoreSummary> {
    const startMs = Date.now();
    const orgIds = await Task.distinct('orgId', { archivedAt: null });

    let tasksUpdated = 0;
    const computedAt = new Date(nowMs);

    for (const orgId of orgIds) {
        const orgIdStr = String(orgId);
        const docs = await Task.find({ orgId, archivedAt: null }).lean();
        if (docs.length === 0) continue;

        const enriched = await enrichTasksWithBlockState(docs, orgIdStr);
        const bulkOps = enriched.map((item) => {
            const { score, reasons } = computeTaskHealthScore(
                {
                    status: item.status,
                    assigneeId: item.assigneeId,
                    dueDate: item.dueDate,
                    estimateHours: item.estimateHours,
                    updatedAt: item.updatedAt,
                    isBlocked: item.isBlocked,
                    blockedForHours: item.blockedForHours,
                },
                nowMs
            );
            return {
                updateOne: {
                    filter: { _id: item._id, orgId },
                    update: {
                        $set: {
                            healthScore: {
                                score,
                                reasons,
                                computedAt,
                            },
                        },
                    },
                },
            };
        });

        if (bulkOps.length > 0) {
            await Task.bulkWrite(bulkOps, { ordered: false });
            tasksUpdated += bulkOps.length;
        }
    }

    const durationMs = Date.now() - startMs;
    logger.info(
        `[HealthScore] Nightly scoring completed: orgs=${orgIds.length}, tasksUpdated=${tasksUpdated}, durationMs=${durationMs}`
    );

    return {
        orgsProcessed: orgIds.length,
        tasksUpdated,
        durationMs,
    };
}

let healthQueue: Queue | null = null;
let healthWorker: Worker | null = null;

function getRedisConnectionOptions(): Record<string, unknown> | null {
    if (process.env.NODE_ENV === 'test' && !process.env.TEST_REDIS) {
        return null;
    }
    if (process.env.REDIS_URL) {
        return { url: process.env.REDIS_URL };
    }
    if (!process.env.REDIS_HOST) {
        return null;
    }
    return {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
    };
}

function getHealthScoreQueue(): Queue | null {
    if (!healthQueue) {
        const connection = getRedisConnectionOptions();
        if (!connection) return null;
        healthQueue = new Queue(HEALTH_QUEUE_NAME, {
            connection: connection as never,
            defaultJobOptions: {
                attempts: 3,
                backoff: { type: 'exponential', delay: 2000 },
                removeOnComplete: { count: 50 },
                removeOnFail: { count: 100 },
            },
        });
    }
    return healthQueue;
}

export async function scheduleNightlyHealthScoreJob(): Promise<boolean> {
    const queue = getHealthScoreQueue();
    if (!queue) return false;
    await queue.upsertJobScheduler(
        'nightly-task-health-scores-0200-utc',
        { pattern: '0 2 * * *', tz: 'UTC' },
        { name: 'compute-nightly-health-scores', data: {} }
    );
    return true;
}

export function createHealthScoreWorker(): Worker | null {
    const connection = getRedisConnectionOptions();
    if (!connection) return null;

    healthWorker = new Worker(
        HEALTH_QUEUE_NAME,
        async () => processNightlyHealthScores(),
        { connection: connection as never, concurrency: 1 }
    );

    healthWorker.on('failed', (job, err) => {
        logger.error(
            `[HealthScore] Job ${job?.id ?? 'unknown'} failed: ${err?.message ?? 'unknown error'}`
        );
    });

    return healthWorker;
}

export async function initHealthScoreJob(): Promise<boolean> {
    const worker = createHealthScoreWorker();
    if (!worker) return false;
    await scheduleNightlyHealthScoreJob();
    return true;
}

export async function closeHealthScoreJob(): Promise<void> {
    if (healthWorker) {
        await healthWorker.close();
        healthWorker = null;
    }
    if (healthQueue) {
        await healthQueue.close();
        healthQueue = null;
    }
}
