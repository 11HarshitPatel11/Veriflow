const express = require('express');
const router = express.Router();
const announcementController = require('./announcement.controller');
const { protect, restrictTo } = require('../../../middlewares/auth.middleware');
const { tenantGuard } = require('../../../middlewares/tenant.middleware');
const validate = require('../../../middlewares/validate.middleware');
const { createAnnouncementSchema } = require('../communication.schemas');

router.use(protect, tenantGuard);

router.route('/')
    .get(announcementController.getAnnouncements)
    .post(restrictTo('ADMIN'), validate(createAnnouncementSchema), announcementController.createAnnouncement);

module.exports = router;
