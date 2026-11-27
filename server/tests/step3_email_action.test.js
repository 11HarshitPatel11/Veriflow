const request = require('supertest');
const app = require('../src/app');
const Workflow = require('../src/modules/workflow/workflow.model');
const WorkflowToken = require('../src/modules/workflow/workflowToken.model');
const { connectDB, clearDB, closeDB, setupTestContext, createUser } = require('./helpers');
const { generateApprovalToken } = require('../src/services/email.service');

describe('STEP 3: Email-Action Privilege Escalation Prevention', () => {
    let ctx;
    let financeUser;
    let employeeUser;
    let workflow;

    beforeAll(async () => {
        await connectDB();
    });

    beforeEach(async () => {
        await clearDB();
        ctx = await setupTestContext('EmailTest');

        financeUser = await createUser({
            name: 'Finance User',
            email: 'finance@test.com',
            orgId: ctx.org._id,
            role: 'FINANCE'
        });

        employeeUser = await createUser({
            name: 'Regular Employee',
            email: 'regular@test.com',
            orgId: ctx.org._id,
            role: 'EMPLOYEE'
        });

        // Create a submitted approval workflow with Level 1: FINANCE
        workflow = await Workflow.create({
            orgId: ctx.org._id,
            type: 'APPROVAL',
            title: 'Q3 Budget Request',
            description: 'Budget for team tools',
            status: 'SUBMITTED',
            createdBy: ctx.user._id,
            approvalSteps: [
                {
                    level: 1,
                    role: 'FINANCE',
                    status: 'PENDING'
                }
            ],
            history: []
        });
    });

    afterAll(async () => {
        await closeDB();
    });

    it('successfully approves workflow when valid token for authorized approver is confirmed', async () => {
        const token = await generateApprovalToken(workflow._id, 1, 'APPROVE', financeUser._id);

        const res = await request(app)
            .post(`/api/workflows/${workflow._id}/email-action-confirm`)
            .send({ token });

        expect(res.status).toBe(200);
        expect(res.text).toContain('Workflow Approved');

        const updatedWf = await Workflow.findById(workflow._id);
        expect(updatedWf.status).toBe('APPROVED');
        expect(updatedWf.approvalSteps[0].status).toBe('APPROVED');
        expect(updatedWf.approvalSteps[0].approvedBy.toString()).toBe(financeUser._id.toString());
    });

    it('rejects approval when token is issued for user with wrong role (e.g. EMPLOYEE for FINANCE step)', async () => {
        // Token issued for employeeUser who has role EMPLOYEE, but step requires FINANCE
        const token = await generateApprovalToken(workflow._id, 1, 'APPROVE', employeeUser._id);

        const res = await request(app)
            .post(`/api/workflows/${workflow._id}/email-action-confirm`)
            .send({ token });

        expect(res.status).toBe(400);
        expect(res.text).toContain('Only users with role FINANCE can approve at this level');

        const wfAfter = await Workflow.findById(workflow._id);
        expect(wfAfter.status).toBe('SUBMITTED');
        expect(wfAfter.approvalSteps[0].status).toBe('PENDING');
    });

    it('rejects reuse of an already-consumed email token (atomic single-use)', async () => {
        const token = await generateApprovalToken(workflow._id, 1, 'APPROVE', financeUser._id);

        // First use: succeeds
        const res1 = await request(app)
            .post(`/api/workflows/${workflow._id}/email-action-confirm`)
            .send({ token });
        expect(res1.status).toBe(200);

        // Second use: fails
        const res2 = await request(app)
            .post(`/api/workflows/${workflow._id}/email-action-confirm`)
            .send({ token });
        expect(res2.status).toBe(400);
        expect(res2.text).toMatch(/already.*used/i);
    });

    it('rejects token when level does not match the pending step', async () => {
        // Token issued for level 2, but workflow is at level 1
        const token = await generateApprovalToken(workflow._id, 2, 'APPROVE', financeUser._id);

        const res = await request(app)
            .post(`/api/workflows/${workflow._id}/email-action-confirm`)
            .send({ token });

        expect(res.status).toBe(400);
    });

    it('rejects an expired email action token', async () => {
        // Expired token (created in the past)
        const token = await generateApprovalToken(workflow._id, 1, 'APPROVE', financeUser._id, -1000);

        const res = await request(app)
            .post(`/api/workflows/${workflow._id}/email-action-confirm`)
            .send({ token });

        expect(res.status).toBe(400);
        expect(res.text).toMatch(/expired|invalid/i);
    });
});
