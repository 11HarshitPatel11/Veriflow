const express = require('express');
const path = require('path');
const {
    createOrganization,
    getMyOrganizations,
    leaveOrganization,
    listOrgMembers,
    removeMember
} = require('./organization.controller');
const { protect, restrictTo, requireVerifiedEmail } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    createOrgSchema,
    leaveOrgParamSchema,
    removeMemberParamSchema
} = require('./organization.schemas');
const {
    updateCapacitySchema,
    updateMemberCapacityController
} = require(path.join(__dirname, '../../../dist/modules/task/workload.service'));

const router = express.Router();

router.post('/', protect, requireVerifiedEmail, validate(createOrgSchema), createOrganization);
router.get('/mine', protect, getMyOrganizations);
router.post('/:orgId/leave', protect, validate(leaveOrgParamSchema), leaveOrganization);
router.patch(
    '/members/:userId/capacity',
    protect,
    tenantGuard,
    restrictTo('ADMIN'),
    validate(updateCapacitySchema),
    updateMemberCapacityController
);

const orgMembersRouter = express.Router({ mergeParams: true });
orgMembersRouter.get(
    '/',
    protect,
    tenantGuard,
    validate(leaveOrgParamSchema),
    listOrgMembers
);
orgMembersRouter.delete(
    '/:userId',
    protect,
    tenantGuard,
    restrictTo('ADMIN'),
    validate(removeMemberParamSchema),
    removeMember
);

router.orgMembersRouter = orgMembersRouter;
module.exports = router;
