const express = require('express');
const { createRole, getRoles, updateRole, deleteRole } = require('./role.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const { createRoleSchema, updateRoleSchema, deleteRoleSchema } = require('./role.schemas');

const router = express.Router();

// Only ADMIN can manage roles
router.use(protect, tenantGuard, restrictTo('ADMIN'));

router.post('/', validate(createRoleSchema), createRole);
router.get('/', getRoles);
router.patch('/:id', validate(updateRoleSchema), updateRole);
router.delete('/:id', validate(deleteRoleSchema), deleteRole);

module.exports = router;
