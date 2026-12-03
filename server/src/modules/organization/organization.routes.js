const express = require('express');
const path = require('path');
const {
    createOrganization,
    getMyOrganizations,
    leaveOrganization
} = require('./organization.controller');
const { protect, restrictTo, requireVerifiedEmail } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    createOrgSchema,
    leaveOrgParamSchema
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

module.exports = router;
