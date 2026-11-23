const request = require('supertest');
const app = require('../src/app');
const AuditLog = require('../src/modules/audit/audit.model');
const Notification = require('../src/modules/notification/notification.model');
const Workflow = require('../src/modules/workflow/workflow.model');
const Comment = require('../src/modules/comment/comment.model');
const Conversation = require('../src/modules/communication/dm/conversation.model');
const AppError = require('../src/utils/AppError');
const { connectDB, clearDB, closeDB, setupTestContext } = require('./helpers');

describe('STEP 9: Audit Immutability, Indexing, and Central Error Handling', () => {
    let ctx;
    let auditEntry;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctx = await setupTestContext('QualityTest');

        auditEntry = await AuditLog.create({
            orgId: ctx.org._id,
            actorId: ctx.user._id,
            action: 'TEST_ACTION',
            entityType: 'WORKFLOW',
            entityId: ctx.org._id,
            details: { test: true }
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    describe('Audit Log Immutability', () => {
        it('throws an error when attempting to update an audit log via updateOne or findOneAndUpdate', async () => {
            await expect(
                AuditLog.updateOne({ _id: auditEntry._id }, { $set: { action: 'MUTATED' } })
            ).rejects.toThrow(/immutable/i);

            await expect(
                AuditLog.findOneAndUpdate({ _id: auditEntry._id }, { $set: { action: 'MUTATED' } })
            ).rejects.toThrow(/immutable/i);
        });

        it('throws an error when attempting to delete an audit log via deleteOne, deleteMany, or findOneAndDelete', async () => {
            await expect(
                AuditLog.deleteOne({ _id: auditEntry._id })
            ).rejects.toThrow(/immutable/i);

            await expect(
                AuditLog.deleteMany({ orgId: ctx.org._id })
            ).rejects.toThrow(/immutable/i);

            await expect(
                AuditLog.findOneAndDelete({ _id: auditEntry._id })
            ).rejects.toThrow(/immutable/i);
        });

        it('supports expanded entityType enum including INVITE, ROLE, CHANNEL, ANNOUNCEMENT, EVENT', async () => {
            const inviteLog = await AuditLog.create({
                orgId: ctx.org._id,
                actorId: ctx.user._id,
                action: 'INVITE_SENT',
                entityType: 'INVITE',
                entityId: ctx.org._id
            });
            expect(inviteLog.entityType).toBe('INVITE');
        });
    });

    describe('Registered Schema Indexes', () => {
        it('AuditLog has { orgId: 1, createdAt: -1 } index', () => {
            const indexes = AuditLog.schema.indexes();
            const hasIndex = indexes.some(idx => idx[0].orgId === 1 && idx[0].createdAt === -1);
            expect(hasIndex).toBe(true);
        });

        it('Notification has { userId: 1, isRead: 1, createdAt: -1 } index', () => {
            const indexes = Notification.schema.indexes();
            const hasIndex = indexes.some(idx => idx[0].userId === 1 && idx[0].isRead === 1 && idx[0].createdAt === -1);
            expect(hasIndex).toBe(true);
        });

        it('Workflow has { orgId: 1, status: 1, createdAt: -1 } index', () => {
            const indexes = Workflow.schema.indexes();
            const hasIndex = indexes.some(idx => idx[0].orgId === 1 && idx[0].status === 1 && idx[0].createdAt === -1);
            expect(hasIndex).toBe(true);
        });

        it('Comment has { orgId: 1, workflowId: 1 } index', () => {
            const indexes = Comment.schema.indexes();
            const hasIndex = indexes.some(idx => idx[0].orgId === 1 && idx[0].workflowId === 1);
            expect(hasIndex).toBe(true);
        });

        it('Conversation has { orgId: 1, participants: 1 } index', () => {
            const indexes = Conversation.schema.indexes();
            const hasIndex = indexes.some(idx => idx[0].orgId === 1 && idx[0].participants === 1);
            expect(hasIndex).toBe(true);
        });
    });

    describe('Central Error Handling & Request IDs', () => {
        it('attaches x-request-id header to every response', async () => {
            const res = await request(app).get('/');
            expect(res.headers['x-request-id']).toBeDefined();
            expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
        });

        it('returns standardized error format on handled errors', async () => {
            const res = await request(app).get('/api/unknown/missing');
            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toBeDefined();
            expect(res.body.error.code).toBeDefined();
            expect(res.body.error.requestId).toBeDefined();
            // Legacy message preserved
            expect(res.body.message).toBeDefined();
        });
    });
});
