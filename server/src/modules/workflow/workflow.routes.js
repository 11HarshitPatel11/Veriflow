const express = require('express');
const { createWorkflow, getWorkflows, getWorkflowById, updateStatus, approveStep, emailAction, emailActionConfirm } = require('./workflow.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const commentRoutes = require('../comment/comment.routes');

const router = express.Router();

router.post('/', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), createWorkflow);
router.get('/', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), getWorkflows);
router.get('/:id', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), getWorkflowById);
router.patch('/:id/status', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'EMPLOYEE', 'HR', 'FINANCE'), updateStatus);
router.post('/:id/approve', protect, tenantGuard, restrictTo('ADMIN', 'MANAGER', 'HR', 'FINANCE'), approveStep);
router.get('/:id/email-action', emailAction);
router.post('/:id/email-action-confirm', emailActionConfirm);

// Comments Router
router.use('/:id/comments', commentRoutes);

module.exports = router;
