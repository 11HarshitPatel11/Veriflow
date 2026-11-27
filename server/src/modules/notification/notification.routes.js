const express = require('express');
const { getMyNotifications, markAsRead, markAllAsRead } = require('./notification.controller');
const { protect } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const { getNotificationsSchema, markAsReadSchema } = require('./notification.schemas');

const router = express.Router();

router.use(protect); // protect all notification routes
router.get('/', validate(getNotificationsSchema), getMyNotifications);
router.patch('/read-all', markAllAsRead);
router.patch('/:id/read', validate(markAsReadSchema), markAsRead);

module.exports = router;
