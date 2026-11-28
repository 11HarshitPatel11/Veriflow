const express = require('express');
const {
    createOrganization,
    getMyOrganizations,
    leaveOrganization
} = require('./organization.controller');
const { protect, requireVerifiedEmail } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    createOrgSchema,
    leaveOrgParamSchema
} = require('./organization.schemas');

const router = express.Router();

router.post('/', protect, requireVerifiedEmail, validate(createOrgSchema), createOrganization);
router.get('/mine', protect, getMyOrganizations);
router.post('/:orgId/leave', protect, validate(leaveOrgParamSchema), leaveOrganization);

module.exports = router;
