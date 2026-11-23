const express = require('express');
const router = express.Router({ mergeParams: true });
const inviteController = require('./invite.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');

// Public route for frontend to validate token on the join page
router.get('/:token/validate', inviteController.validateToken);

// Protected routes (require user to be logged in)
router.use(protect);

// Accept invite (user must be logged in, email must match)
router.post('/accept', inviteController.acceptInvite);

// Organization specific routes (require ADMIN role)
// Note: mergeParams allows us to access orgId from /api/orgs/:orgId/invites
router.use(tenantGuard, restrictTo('ADMIN'));

router.post('/', inviteController.inviteMember);
router.get('/', inviteController.getOrganizationInvites);
router.post('/:id/resend', inviteController.resendInvite);
router.patch('/:id/revoke', inviteController.revokeInvite);

module.exports = router;
