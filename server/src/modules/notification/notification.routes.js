const express = require('express');
const { getMyNotifications, markAsRead, markAllAsRead } = require('./notification.controller');
const { protect } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.use(protect); // protect all notification routes
router.get('/', getMyNotifications);
router.patch('/read-all', markAllAsRead);
router.patch('/:id/read', markAsRead);

module.exports = router;
