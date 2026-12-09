const { initCronJobs } = require('../src/jobs/cron');
const emailQueueModule = require('../src/queues/email.queue');
const emailService = require('../src/services/email.service');

describe('Inline Email Worker & No-Worker Direct Dispatch Fallback', () => {
    const originalWorkerInline = process.env.WORKER_INLINE;

    afterEach(() => {
        jest.restoreAllMocks();
        if (originalWorkerInline === undefined) {
            delete process.env.WORKER_INLINE;
        } else {
            process.env.WORKER_INLINE = originalWorkerInline;
        }
    });

    it('starts email worker inline when WORKER_INLINE=true and processes each idempotencyKey once', async () => {
        process.env.WORKER_INLINE = 'true';

        // In-memory BullMQ queue/worker simulation preserving jobId deduplication
        const jobsById = new Map();
        const delivered = [];
        let registeredProcessor = null;

        const mockQueue = {
            add: jest.fn(async (name, data, opts = {}) => {
                const jobId = opts.jobId || `auto-${jobsById.size + 1}`;
                if (jobsById.has(jobId)) {
                    return jobsById.get(jobId);
                }
                const job = { id: jobId, name, data, opts };
                jobsById.set(jobId, job);
                if (registeredProcessor) {
                    const res = await registeredProcessor(job);
                    delivered.push({ jobId, res });
                }
                return job;
            }),
            getWorkersCount: jest.fn(async () => (registeredProcessor ? 1 : 0))
        };

        const createWorkerSpy = jest
            .spyOn(emailQueueModule, 'createEmailWorker')
            .mockImplementation((processor) => {
                registeredProcessor = processor;
                return { closing: false, close: async () => {} };
            });

        jest.spyOn(emailQueueModule, 'isEmailWorkerRunning').mockImplementation(() => Boolean(registeredProcessor));
        jest.spyOn(emailQueueModule, 'getEmailQueue').mockReturnValue(mockQueue);

        await initCronJobs();
        expect(createWorkerSpy).toHaveBeenCalledTimes(1);
        expect(typeof registeredProcessor).toBe('function');

        // Enqueue with inline worker active + duplicate idempotency key
        const first = await emailService.sendEmail(
            'user@veriflow.test',
            'Verify Email',
            '<p>Verify</p>',
            { idempotencyKey: 'verify:user-1', forceSend: true, bypassTestMock: true }
        );
        const second = await emailService.sendEmail(
            'user@veriflow.test',
            'Verify Email',
            '<p>Verify</p>',
            { idempotencyKey: 'verify:user-1', forceSend: true, bypassTestMock: true }
        );

        expect(first.status).toBe('enqueued');
        expect(second.status).toBe('enqueued');
        expect(mockQueue.add).toHaveBeenCalledTimes(2);
        // BullMQ deduplication by jobId -> processor runs exactly once
        expect(delivered).toHaveLength(1);
    });

    it('falls back to direct dispatch when queue exists but no worker is running', async () => {
        const mockQueue = {
            add: jest.fn(),
            getWorkersCount: jest.fn(async () => 0)
        };

        jest.spyOn(emailQueueModule, 'isEmailWorkerRunning').mockReturnValue(false);
        jest.spyOn(emailQueueModule, 'getEmailQueue').mockReturnValue(mockQueue);

        const result = await emailService.sendEmail(
            'fallback@veriflow.test',
            'Invite Link',
            '<p>Join</p>',
            { idempotencyKey: 'invite:fallback-1', forceSend: true, bypassTestMock: true }
        );

        expect(mockQueue.getWorkersCount).toHaveBeenCalledTimes(1);
        expect(mockQueue.add).not.toHaveBeenCalled();
        expect(result.driver).toBe('log');
        expect(result.status).toBe('logged');
    });
});
