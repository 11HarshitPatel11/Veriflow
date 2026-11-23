const express = require('express');
const { getAuditLogs } = require('./audit.controller');
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');

const router = express.Router();

// Only ADMIN and HR can see audit logs
router.get('/', protect, tenantGuard, restrictTo('ADMIN', 'HR'), getAuditLogs);

module.exports = router;
