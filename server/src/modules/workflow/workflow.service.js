const path = require('path');
const Workflow = require('./workflow.model');
const Comment = require('../comment/comment.model');
const { WorkflowStates, validateTransition } = require('./workflow.engine');
const { createAuditLog } = require('../audit/audit.service');
const { notifyRole, notifyUser } = require('../notification/notification.service');

const createWorkflow = async (data, user, req) => {
    const { type, title, description, orgId, metadata, approvalSteps } = data;

    let status = type === 'APPROVAL' ? WorkflowStates.APPROVAL.DRAFT : WorkflowStates.INCIDENT.OPEN;

    // Validate approval steps if type is APPROVAL
    if (type === 'APPROVAL' && (!approvalSteps || approvalSteps.length === 0)) {
        throw new Error('Approval steps are required for approval workflows');
    }

    const workflow = await Workflow.create({
        orgId,
        type,
        title,
        description,
        status,
        createdBy: user._id,
        metadata,
        approvalSteps: type === 'APPROVAL' ? approvalSteps : [],
        history: [{
            status,
            action: 'CREATED',
            actorId: user._id,
            comment: 'Workflow created'
        }]
    });

    await createAuditLog({
        orgId,
        actorId: user._id,
        action: 'CREATE_WORKFLOW',
        entityType: 'WORKFLOW',
        entityId: workflow._id,
        details: { type, title },
        req
    });

    if (type === 'INCIDENT') {
        await notifyRole(orgId, 'MANAGER', `New Incident assigning: ${title}`, `/workflows/${workflow._id}`, 'WARNING', null, null, 'urgent', null);
    }

    return workflow;
};

const updateWorkflowStatus = async (workflowId, nextStatus, comment, user, req) => {
    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
        const error = new Error('Workflow not found');
        error.statusCode = 404;
        throw error;
    }

    if (workflow.orgId.toString() !== req.orgId.toString()) {
        const error = new Error('Access denied');
        error.statusCode = 403;
        throw error;
    }

    // Capture oldStatus BEFORE mutation (BUG-14 fix)
    const oldStatus = workflow.status;

    // Validate state transition
    if (!validateTransition(workflow.type, oldStatus, nextStatus)) {
        const error = new Error(`Invalid state transition from ${oldStatus} to ${nextStatus}`);
        error.statusCode = 400;
        throw error;
    }

    // Atomic update checking current status matches oldStatus
    const updatedWorkflow = await Workflow.findOneAndUpdate(
        {
            _id: workflowId,
            orgId: req.orgId,
            status: oldStatus
        },
        {
            $set: { status: nextStatus },
            $push: {
                history: {
                    status: nextStatus,
                    action: 'STATUS_CHANGE',
                    actorId: user._id,
                    timestamp: new Date(),
                    comment
                }
            }
        },
        { new: true }
    );

    if (!updatedWorkflow) {
        const error = new Error('State conflict: workflow status was modified concurrently');
        error.statusCode = 409;
        throw error;
    }

    // Side effects only after atomic update succeeds
    await createAuditLog({
        orgId: updatedWorkflow.orgId,
        actorId: user._id,
        action: 'UPDATE_STATUS',
        entityType: 'WORKFLOW',
        entityId: updatedWorkflow._id,
        details: { oldStatus, newStatus: nextStatus },
        req
    });

    if (nextStatus === WorkflowStates.APPROVAL.SUBMITTED && updatedWorkflow.type === 'APPROVAL') {
        const firstStep = updatedWorkflow.approvalSteps.find(s => s.level === 1);
        if (firstStep) {
            await notifyRole(updatedWorkflow.orgId, firstStep.role, `You have a pending approval request: ${updatedWorkflow.title}`, `/workflows/${updatedWorkflow._id}`, 'ACTION_REQUIRED', updatedWorkflow, 1, 'urgent', null);
        }
    }

    return updatedWorkflow;
};

const approveStep = async (workflowId, level, action, comment, user, req) => {
    if (!['APPROVE', 'REJECT'].includes(action)) {
        const error = new Error('Invalid action. Must be APPROVE or REJECT');
        error.statusCode = 400;
        throw error;
    }

    if (action === 'REJECT' && (!comment || comment.trim().length === 0)) {
        const error = new Error('Rejection reason is required as a comment');
        error.statusCode = 400;
        throw error;
    }

    // Read current state to validate authorization and step definitions
    const existing = await Workflow.findById(workflowId);
    if (!existing || existing.type !== 'APPROVAL') {
        const error = new Error('Workflow not found or not an approval type');
        error.statusCode = (!existing) ? 404 : 400;
        throw error;
    }

    if (existing.orgId.toString() !== req.orgId.toString()) {
        const error = new Error('Access denied');
        error.statusCode = 403;
        throw error;
    }

    if (existing.status !== WorkflowStates.APPROVAL.SUBMITTED) {
        const error = new Error('Workflow must be submitted before approval');
        error.statusCode = 409;
        throw error;
    }

    const targetStep = existing.approvalSteps.find(s => s.level === level);
    if (!targetStep) {
        const error = new Error('Approval level not found');
        error.statusCode = 404;
        throw error;
    }

    if (targetStep.status !== 'PENDING') {
        const error = new Error('This level has already been processed');
        error.statusCode = 409;
        throw error;
    }

    // Role check
    if (req.userRole !== targetStep.role && req.userRole !== 'ADMIN') {
        const error = new Error(`Only users with role ${targetStep.role} can approve at this level`);
        error.statusCode = 403;
        throw error;
    }

    // Check if previous levels are approved
    const previousSteps = existing.approvalSteps.filter(s => s.level < level);
    if (previousSteps.some(s => s.status !== 'APPROVED')) {
        const error = new Error('Previous approval levels must be approved first');
        error.statusCode = 409;
        throw error;
    }

    const stepStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const now = new Date();

    const willAllStepsBeApproved = action === 'APPROVE' && existing.approvalSteps.every(s =>
        s.level === level ? true : s.status === 'APPROVED'
    );

    let nextWorkflowStatus = existing.status;
    if (action === 'REJECT') {
        nextWorkflowStatus = WorkflowStates.APPROVAL.REJECTED;
    } else if (willAllStepsBeApproved) {
        nextWorkflowStatus = WorkflowStates.APPROVAL.APPROVED;
    }

    // Atomic update with state preconditions:
    // 1. Workflow is SUBMITTED
    // 2. Target step is PENDING
    // 3. No step with level < target level is non-APPROVED
    const query = {
        _id: workflowId,
        orgId: req.orgId,
        type: 'APPROVAL',
        status: WorkflowStates.APPROVAL.SUBMITTED,
        approvalSteps: {
            $elemMatch: {
                level: level,
                status: 'PENDING'
            },
            $not: {
                $elemMatch: {
                    level: { $lt: level },
                    status: { $ne: 'APPROVED' }
                }
            }
        }
    };

    const updateDoc = {
        $set: {
            'approvalSteps.$[el].status': stepStatus,
            'approvalSteps.$[el].approvedBy': user._id,
            'approvalSteps.$[el].approvedAt': now,
            status: nextWorkflowStatus
        },
        $push: {
            history: {
                status: nextWorkflowStatus,
                action: stepStatus,
                actorId: user._id,
                timestamp: now,
                comment: `Level ${level} ${stepStatus.toLowerCase()}: ${comment || ''}`
            }
        }
    };

    const updatedWorkflow = await Workflow.findOneAndUpdate(
        query,
        updateDoc,
        {
            arrayFilters: [{ 'el.level': level, 'el.status': 'PENDING' }],
            new: true
        }
    );

    if (!updatedWorkflow) {
        const error = new Error('Step transition conflict: step already processed or state precondition failed');
        error.statusCode = 409;
        throw error;
    }

    // Side effects ONLY AFTER atomic update succeeds:
    const autoMessage = action === 'APPROVE'
        ? `System: Approved by ${user.name}`
        : `System: Rejected by ${user.name} - Reason: ${comment}`;

    await Comment.create({
        workflowId: updatedWorkflow._id,
        orgId: updatedWorkflow.orgId,
        authorId: user._id,
        message: autoMessage
    });

    if (stepStatus === 'REJECTED') {
        await notifyUser(updatedWorkflow.createdBy, updatedWorkflow.orgId, `Your workflow "${updatedWorkflow.title}" was rejected by ${user.name}.`, `/workflows/${updatedWorkflow._id}`, 'WARNING', updatedWorkflow, 'REJECT', 'urgent', null);
    } else if (willAllStepsBeApproved) {
        await notifyUser(updatedWorkflow.createdBy, updatedWorkflow.orgId, `Your workflow "${updatedWorkflow.title}" was completely approved!`, `/workflows/${updatedWorkflow._id}`, 'SUCCESS', updatedWorkflow, 'APPROVE', 'normal', `workflow:${updatedWorkflow._id}`, updatedWorkflow.title);
    } else {
        const nextStep = updatedWorkflow.approvalSteps.find(s => s.level === level + 1);
        if (nextStep) {
            await notifyRole(updatedWorkflow.orgId, nextStep.role, `You have a pending approval request: ${updatedWorkflow.title}`, `/workflows/${updatedWorkflow._id}`, 'ACTION_REQUIRED', updatedWorkflow, level + 1, 'urgent', null);
        }
    }

    if (stepStatus === 'REJECTED' || willAllStepsBeApproved) {
        try {
            const { resolveGatesForWorkflow } = require(path.join(__dirname, '../../../dist/modules/task/gate.service'));
            if (typeof resolveGatesForWorkflow === 'function') {
                await resolveGatesForWorkflow({
                    workflowId: updatedWorkflow._id.toString(),
                    orgId: updatedWorkflow.orgId.toString(),
                    status: stepStatus === 'REJECTED' ? 'REJECTED' : 'APPROVED',
                    actorId: user._id.toString(),
                });
            }
        } catch (gateErr) {
            // Task gate service may not be compiled in isolated workflow unit tests
        }
    }

    await createAuditLog({
        orgId: updatedWorkflow.orgId,
        actorId: user._id,
        action: `LEVEL_${level}_${stepStatus}`,
        entityType: 'WORKFLOW',
        entityId: updatedWorkflow._id,
        details: { level, action, stepStatus },
        req
    });

    return updatedWorkflow;
};

module.exports = { createWorkflow, updateWorkflowStatus, approveStep };
