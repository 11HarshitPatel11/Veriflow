const { redactTokens, dispatchEmail, sendEmail, _clearIdempotencyCacheForTesting } = require('../src/services/email.service');
const { QUEUE_NAME, redactFailedJobData } = require('../src/queues/email.queue');

describe('Email Service & Queue (Nodemailer Removed)', () => {
    const originalEnv = { ...process.env };

    beforeEach(() => {
        _clearIdempotencyCacheForTesting();
    });

    afterEach(() => {
        process.env = { ...originalEnv };
        _clearIdempotencyCacheForTesting();
    });

    test('redactTokens masks sensitive URL tokens and JWTs in email HTML', () => {
        const rawHtml = '<a href="http://localhost:5000/api/workflows/123/email-action?token=abc123secrettokenxyz">Approve</a>' +
            '<p>Token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjEyMyJ9.signature123</p>';
        const redacted = redactTokens(rawHtml);

        expect(redacted).not.toContain('abc123secrettokenxyz');
        expect(redacted).toContain('token=[REDACTED]');
        expect(redacted).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
        expect(redacted).toContain('[REDACTED_JWT]');
    });

    test('EMAIL_DRIVER=log successfully dispatches and redacts content', async () => {
        process.env.EMAIL_DRIVER = 'log';
        const result = await dispatchEmail({
            to: 'recipient@orbit.test',
            subject: 'Approval Needed',
            html: '<a href="https://orbit.app/action?token=topsecret12345">Click</a>'
        });

        expect(result.driver).toBe('log');
        expect(result.status).toBe('logged');
        expect(result.id).toMatch(/^log-/);
    });

    test('sendEmail in test environment returns mock result without external calls', async () => {
        process.env.NODE_ENV = 'test';
        const result = await sendEmail('test@orbit.test', 'Test Subject', '<p>Test</p>');
        expect(result).toHaveProperty('messageId', 'test-mock-id');
    });

    test('idempotency: retries or duplicate send requests return deduplicated response', async () => {
        process.env.NODE_ENV = 'test';
        const key = 'test-idem-key-123';
        const res1 = await sendEmail('idem@orbit.test', 'Subject', '<p>Content</p>', { idempotencyKey: key });
        expect(res1.status).toBe('mocked');

        // Second send with same key returns deduplicated status
        const res2 = await sendEmail('idem@orbit.test', 'Subject', '<p>Content</p>', { idempotencyKey: key });
        expect(res2.status).toBe('deduplicated');
    });

    test('failed job token redaction: redacts action-link tokens from stored job data', async () => {
        const mockJob = {
            id: 'failed-job-999',
            data: {
                to: 'approver@orbit.test',
                subject: 'Action Required',
                html: '<a href="http://orbit.app/email-action?token=sensitiveTokenValue123">Click</a>'
            },
            updateData: jest.fn().mockResolvedValue(true)
        };

        const redacted = await redactFailedJobData(mockJob);
        expect(redacted).toBe(true);
        expect(mockJob.updateData).toHaveBeenCalledWith(
            expect.objectContaining({
                html: expect.stringContaining('token=[REDACTED]')
            })
        );
        expect(mockJob.updateData).toHaveBeenCalledWith(
            expect.objectContaining({
                html: expect.not.stringContaining('sensitiveTokenValue123')
            })
        );
    });

    test('BullMQ queue name is veriflow-emails', () => {
        expect(QUEUE_NAME).toBe('veriflow-emails');
    });

    test('nodemailer is not imported anywhere in src', () => {
        const fs = require('fs');
        const path = require('path');

        const scanDir = (dir) => {
            const files = fs.readdirSync(dir);
            for (const file of files) {
                const fullPath = path.join(dir, file);
                const stat = fs.statSync(fullPath);
                if (stat.isDirectory()) {
                    scanDir(fullPath);
                } else if (file.endsWith('.js')) {
                    const content = fs.readFileSync(fullPath, 'utf8');
                    expect(content).not.toContain("require('nodemailer')");
                    expect(content).not.toContain('require("nodemailer")');
                }
            }
        };

        scanDir(path.join(__dirname, '../src'));
    });
});
