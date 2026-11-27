const express = require('express');
const router = express.Router({ mergeParams: true });
const inviteController = require('./invite.controller');
const { protect, restrictTo, requireVerifiedEmail } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    inviteMemberSchema,
    validateTokenSchema,
    acceptInviteSchema,
    inviteIdParamSchema
} = require('./invite.schemas');

// Public route for frontend to validate token on the join page
router.get('/:token/validate', validate(validateTokenSchema), inviteController.validateToken);

// Protected routes (require user to be logged in)
router.use(protect);

// Accept invite (user must be logged in and email verified, email must match)
router.post('/accept', requireVerifiedEmail, validate(acceptInviteSchema), inviteController.acceptInvite);
router.post('/:token/accept', requireVerifiedEmail, (req, res, next) => {
    req.body = req.body || {};
    req.body.token = req.params.token;
    inviteController.acceptInvite(req, res, next);
});

// Organization specific routes (require ADMIN role and verified email)
// Note: mergeParams allows us to access orgId from /api/orgs/:orgId/invites
router.use(tenantGuard, restrictTo('ADMIN'), requireVerifiedEmail);

router.post('/', validate(inviteMemberSchema), inviteController.inviteMember);
router.get('/', inviteController.getOrganizationInvites);
router.post('/:id/resend', validate(inviteIdParamSchema), inviteController.resendInvite);
router.patch('/:id/revoke', validate(inviteIdParamSchema), inviteController.revokeInvite);

module.exports = router;
