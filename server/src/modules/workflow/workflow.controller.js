const workflowService = require('./workflow.service');
const Workflow = require('./workflow.model');

const createWorkflow = async (req, res) => {
    try {
        const workflow = await workflowService.createWorkflow({ ...req.body, orgId: req.orgId }, req.user, req);
        res.status(201).json(workflow);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const getWorkflows = async (req, res) => {
    try {
        const query = { orgId: req.orgId };

        // Filter by type or status if provided
        if (req.query.type) query.type = req.query.type;
        if (req.query.status) query.status = req.query.status;

        // Filter by involvement
        if (req.query.myRequests === 'true') {
            query.createdBy = req.user._id;
        }

        if (req.query.assignedToMe === 'true') {
            query.assignedTo = req.user._id;
        }

        const workflows = await Workflow.find(query)
            .sort({ createdAt: -1 })
            .populate('createdBy', 'name email')
            .populate('assignedTo', 'name email');

        res.json(workflows);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getWorkflowById = async (req, res) => {
    try {
        const workflow = await Workflow.findOne({ _id: req.params.id, orgId: req.orgId })
            .populate('createdBy', 'name email')
            .populate('assignedTo', 'name email')
            .populate('approvalSteps.approvedBy', 'name email')
            .populate('history.actorId', 'name email');

        if (!workflow) {
            return res.status(404).json({ message: 'Workflow not found' });
        }
        res.json(workflow);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateStatus = async (req, res) => {
    try {
        const { status, comment } = req.body;
        const workflow = await workflowService.updateWorkflowStatus(req.params.id, status, comment, req.user, req);
        res.json(workflow);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const approveStep = async (req, res) => {
    try {
        const { level, action, comment } = req.body;
        const workflow = await workflowService.approveStep(req.params.id, level, action, comment, req.user, req);
        res.json(workflow);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const jwt = require('jsonwebtoken');
const User = require('../auth/user.model');

const emailAction = async (req, res) => {
    try {
        const { token } = req.query;
        if (!token) return res.send('<h1>Invalid Link</h1><p>No token provided.</p>');

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const { workflowId, level, action, userId } = decoded;

        if (workflowId !== req.params.id) {
            return res.send('<h1>Invalid Link</h1><p>Workflow mismatch.</p>');
        }

        const user = await User.findById(userId);
        if (!user) return res.send('<h1>Error</h1><p>User not found.</p>');

        res.send(`
            <div style="font-family: sans-serif; max-width: 600px; margin: 40px auto; text-align: center; border: 1px solid #eaeaea; padding: 40px; border-radius: 8px;">
                <h1 style="color: ${action === 'APPROVE' ? '#22c55e' : '#ef4444'};">Confirm ${action === 'APPROVE' ? 'Approval' : 'Rejection'}</h1>
                <p>Are you sure you want to <strong>${action}</strong> this workflow on behalf of ${user.name}?</p>
                <form action="/api/workflows/${workflowId}/email-action-confirm" method="POST">
                    <input type="hidden" name="token" value="${token}" />
                    <button type="submit" style="background-color: ${action === 'APPROVE' ? '#22c55e' : '#ef4444'}; color: white; border: none; padding: 12px 24px; border-radius: 6px; font-size: 16px; cursor: pointer; font-weight: bold; margin-top: 20px;">
                        Yes, Confirm ${action}
                    </button>
                </form>
            </div>
        `);
    } catch (error) {
        res.status(400).send(`<h1>Error Processing Request</h1><p>${error.message}</p>`);
    }
};

const emailActionConfirm = async (req, res) => {
    try {
        const { token } = req.body;
        if (!token) return res.send('<h1>Invalid Link</h1><p>No token provided.</p>');

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const { workflowId, level, action, userId } = decoded;

        const user = await User.findById(userId);
        if (!user) return res.send('<h1>Error</h1><p>User not found.</p>');

        const mockReq = {
            ip: req.ip,
            method: 'POST',
            originalUrl: req.originalUrl,
            headers: req.headers,
            userRole: 'ADMIN',
            orgId: user.organizations[0]?.orgId
        };

        await workflowService.approveStep(workflowId, level, action, `${action}d via Email by ${user.name}`, user, mockReq);
        
        res.send(`
            <div style="font-family: sans-serif; max-width: 600px; margin: 40px auto; text-align: center; border: 1px solid #eaeaea; padding: 40px; border-radius: 8px;">
                <h1 style="color: ${action === 'APPROVE' ? '#22c55e' : '#ef4444'};">Workflow ${action === 'APPROVE' ? 'Approved' : 'Rejected'}!</h1>
                <p>The workflow has been successfully processed.</p>
                <p><a href="${process.env.APP_URL || 'http://localhost:5173'}/workflows/${workflowId}" style="color: #3b82f6; text-decoration: none;">Go to Dashboard</a></p>
            </div>
        `);
    } catch (error) {
        res.status(400).send(`<h1>Error Processing Request</h1><p>${error.message}</p>`);
    }
};

module.exports = { createWorkflow, getWorkflows, getWorkflowById, updateStatus, approveStep, emailAction, emailActionConfirm };
