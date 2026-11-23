const express = require('express');
const { createWorkflow, getWorkflows, getWorkflowById, updateStatus, approveStep, emailAction, emailActionConfirm } = require('./workflow.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    createWorkflowSchema,
    getWorkflowsSchema,
    getWorkflowByIdSchema,
    updateStatusSchema,
    approveStepSchema,
    emailActionSchema,
    emailActionConfirmSchema
} = require('./workflow.schemas');
const commentRoutes = require('../comment/comment.routes');

const router = express.Router();

router.post('/', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), validate(createWorkflowSchema), createWorkflow);
router.get('/', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), validate(getWorkflowsSchema), getWorkflows);
router.get('/:id', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), validate(getWorkflowByIdSchema), getWorkflowById);
router.patch('/:id/status', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), validate(updateStatusSchema), updateStatus);
router.post('/:id/approve', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'HR', 'FINANCE'), validate(approveStepSchema), approveStep);
router.get('/:id/email-action', validate(emailActionSchema), emailAction);
router.post('/:id/email-action-confirm', validate(emailActionConfirmSchema), emailActionConfirm);

// Comments Router
router.use('/:id/comments', commentRoutes);

module.exports = router;
