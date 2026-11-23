const express = require('express');
const router = express.Router();
const announcementController = require('./announcement.controller');
const { protect, restrictTo } = require('../../../middlewares/auth.middleware');
const { tenantGuard } = require('../../../middlewares/tenant.middleware');

router.use(protect, tenantGuard);

router.route('/')
    .get(announcementController.getAnnouncements)
    .post(restrictTo('ADMIN'), announcementController.createAnnouncement);

module.exports = router;
