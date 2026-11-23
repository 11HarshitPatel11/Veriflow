const express = require('express');
const { createRole, getRoles, updateRole, deleteRole } = require('./role.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');

const router = express.Router();

// Only ADMIN can manage roles
router.use(protect, tenantGuard, restrictTo('ADMIN'));

router.post('/', createRole);
router.get('/', getRoles);
router.patch('/:id', updateRole);
router.delete('/:id', deleteRole);

module.exports = router;
