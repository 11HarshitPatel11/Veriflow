const express = require('express');
const router = express.Router();
const announcementController = require('./announcement.controller');
const { protect } = require('../../../middlewares/auth.middleware');

router.use(protect);

router.route('/')
    .get(announcementController.getAnnouncements)
    .post(announcementController.createAnnouncement);

module.exports = router;
