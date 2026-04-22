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
        await notifyRole(orgId, 'MANAGER', `New Incident assigning: ${title}`, `/workflows/${workflow._id}`, 'WARNING');
    }

    return workflow;
};

const updateWorkflowStatus = async (workflowId, nextStatus, comment, user, req) => {
    const workflow = await Workflow.findById(workflowId);
    if (!workflow) throw new Error('Workflow not found');

    // Role check for multi-tenant (already done in middleware but good to be safe)
    if (workflow.orgId.toString() !== req.orgId.toString()) {
        throw new Error('Access denied');
    }

    // Validate state transition
    if (!validateTransition(workflow.type, workflow.status, nextStatus)) {
        throw new Error(`Invalid state transition from ${workflow.status} to ${nextStatus}`);
    }

    workflow.status = nextStatus;
    workflow.history.push({
        status: nextStatus,
        action: 'STATUS_CHANGE',
        actorId: user._id,
        comment
    });

    await workflow.save();

    await createAuditLog({
        orgId: workflow.orgId,
        actorId: user._id,
        action: 'UPDATE_STATUS',
        entityType: 'WORKFLOW',
        entityId: workflow._id,
        details: { oldStatus: workflow.status, newStatus: nextStatus },
        req
    });

    if (nextStatus === WorkflowStates.APPROVAL.SUBMITTED && workflow.type === 'APPROVAL') {
        const firstStep = workflow.approvalSteps.find(s => s.level === 1);
        if (firstStep) {
            await notifyRole(workflow.orgId, firstStep.role, `You have a pending approval request: ${workflow.title}`, `/workflows/${workflow._id}`, 'ACTION_REQUIRED', workflow, 1);
        }
    }

    return workflow;
};

const approveStep = async (workflowId, level, action, comment, user, req) => {
    const workflow = await Workflow.findById(workflowId);
    if (!workflow || workflow.type !== 'APPROVAL') {
        throw new Error('Workflow not found or not an approval type');
    }

    // Check if workflow is in SUBMITTED state
    if (workflow.status !== WorkflowStates.APPROVAL.SUBMITTED) {
        throw new Error('Workflow must be submitted before approval');
    }

    // Find the step
    const step = workflow.approvalSteps.find(s => s.level === level);
    if (!step) throw new Error('Approval level not found');

    if (step.status !== 'PENDING') {
        throw new Error('This level has already been processed');
    }

    // Check if previous levels are approved
    const previousSteps = workflow.approvalSteps.filter(s => s.level < level);
    if (previousSteps.some(s => s.status !== 'APPROVED')) {
        throw new Error('Previous approval levels must be approved first');
    }

    if (action === 'REJECT' && (!comment || comment.trim().length === 0)) {
        throw new Error('Rejection reason is required as a comment');
    }

    // Check role permission (req.userRole attached by middleware)
    if (req.userRole !== step.role && req.userRole !== 'ADMIN') {
        throw new Error(`Only users with role ${step.role} can approve at this level`);
    }

    // Update step
    step.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    step.approvedBy = user._id;
    step.approvedAt = new Date();

    workflow.history.push({
        status: workflow.status,
        action: step.status,
        actorId: user._id,
        comment: `Level ${level} ${step.status.toLowerCase()}: ${comment || ''}`
    });

    // Auto add comment for Approval/Rejection
    const autoMessage = action === 'APPROVE'
        ? `System: Approved by ${user.name}`
        : `System: Rejected by ${user.name} - Reason: ${comment}`;
        
    await Comment.create({
        workflowId: workflow._id,
        orgId: workflow.orgId,
        authorId: user._id,
        message: autoMessage
    });

    // Check if workflow should change final status
    if (step.status === 'REJECTED') {
        workflow.status = WorkflowStates.APPROVAL.REJECTED;
        await notifyUser(workflow.createdBy, workflow.orgId, `Your workflow "${workflow.title}" was rejected by ${user.name}.`, `/workflows/${workflow._id}`, 'WARNING', workflow, 'REJECT');
    } else {
        // Check if all steps are approved
        const allApproved = workflow.approvalSteps.every(s => s.status === 'APPROVED');
        if (allApproved) {
            workflow.status = WorkflowStates.APPROVAL.APPROVED;
            await notifyUser(workflow.createdBy, workflow.orgId, `Your workflow "${workflow.title}" was completely approved!`, `/workflows/${workflow._id}`, 'SUCCESS', workflow, 'APPROVE');
        } else {
            const nextStep = workflow.approvalSteps.find(s => s.level === level + 1);
            if (nextStep) {
                await notifyRole(workflow.orgId, nextStep.role, `You have a pending approval request: ${workflow.title}`, `/workflows/${workflow._id}`, 'ACTION_REQUIRED', workflow, level + 1);
            }
        }
    }

    await workflow.save();

    await createAuditLog({
        orgId: workflow.orgId,
        actorId: user._id,
        action: `LEVEL_${level}_${step.status}`,
        entityType: 'WORKFLOW',
        entityId: workflow._id,
        details: { level, action, stepStatus: step.status },
        req
    });

    return workflow;
};

module.exports = { createWorkflow, updateWorkflowStatus, approveStep };
