const request = require('supertest');
const app = require('../src/app');
const Workflow = require('../src/modules/workflow/workflow.model');
const Comment = require('../src/modules/comment/comment.model');
const AuditLog = require('../src/modules/audit/audit.model');
const { connectDB, clearDB, closeDB, setupTestContext, createUser, createToken } = require('./helpers');

describe('STEP 4: Atomic Workflow Transitions & Race Condition Prevention', () => {
    let ctx;
    let managerUser;
    let managerHeaders;
    let workflow;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctx = await setupTestContext('AtomicTest');

        managerUser = await createUser({
            name: 'Manager One',
            email: 'manager1@test.com',
            orgId: ctx.org._id,
            role: 'MANAGER'
        });

        const managerToken = createToken(managerUser._id);
        managerHeaders = {
            Authorization: `Bearer ${managerToken}`,
            'x-org-id': ctx.org._id.toString()
        };

        // Create a submitted approval workflow with Level 1: MANAGER
        workflow = await Workflow.create({
            orgId: ctx.org._id,
            type: 'APPROVAL',
            title: 'Equipment Purchase Request',
            description: 'New monitors for design team',
            status: 'SUBMITTED',
            createdBy: ctx.user._id,
            approvalSteps: [
                {
                    level: 1,
                    role: 'MANAGER',
                    status: 'PENDING'
                }
            ],
            history: []
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    it('handles 10 concurrent approval requests atomically: exactly 1 succeeds, exactly 1 comment and 1 audit log created', async () => {
        // Fire 10 concurrent requests to approve Level 1 simultaneously
        const requests = Array.from({ length: 10 }, (_, i) =>
            request(app)
                .post(`/api/workflows/${workflow._id}/approve`)
                .set(managerHeaders)
                .send({
                    level: 1,
                    action: 'APPROVE',
                    comment: `Approval attempt ${i}`
                })
        );

        const responses = await Promise.all(requests);

        const successes = responses.filter(r => r.status === 200);
        const conflicts = responses.filter(r => r.status === 409 || r.status === 400);

        // Exactly one request must succeed
        expect(successes).toHaveLength(1);
        // The remaining 9 must fail due to state precondition conflict
        expect(conflicts).toHaveLength(9);

        // Verify side effects: exactly one system comment created
        const comments = await Comment.find({ workflowId: workflow._id });
        expect(comments).toHaveLength(1);

        // Verify audit logs: exactly one LEVEL_1_APPROVED audit entry created
        const auditLogs = await AuditLog.find({
            entityId: workflow._id,
            action: 'LEVEL_1_APPROVED'
        });
        expect(auditLogs).toHaveLength(1);

        // Verify workflow document final state
        const finalWf = await Workflow.findById(workflow._id);
        expect(finalWf.status).toBe('APPROVED');
        expect(finalWf.approvalSteps[0].status).toBe('APPROVED');
    });

    it('correctly records distinct oldStatus and newStatus in audit logs (BUG-14 fix)', async () => {
        // Create a draft incident workflow
        const inc = await Workflow.create({
            orgId: ctx.org._id,
            type: 'INCIDENT',
            title: 'Server Latency Spike',
            description: 'High p99 latency observed',
            status: 'OPEN',
            createdBy: ctx.user._id,
            approvalSteps: [],
            history: []
        });

        const res = await request(app)
            .patch(`/api/workflows/${inc._id}/status`)
            .set(managerHeaders)
            .send({
                status: 'IN_PROGRESS',
                comment: 'Investigating database pool'
            });

        expect(res.status).toBe(200);

        const audit = await AuditLog.findOne({
            entityId: inc._id,
            action: 'UPDATE_STATUS'
        });

        expect(audit).not.toBeNull();
        expect(audit.details.oldStatus).toBe('OPEN');
        expect(audit.details.newStatus).toBe('IN_PROGRESS');
        expect(audit.details.oldStatus).not.toEqual(audit.details.newStatus);
    });
});
