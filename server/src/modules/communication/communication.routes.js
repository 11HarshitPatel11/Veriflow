const express = require('express');
const router = express.Router();

const channelRoutes = require('./channels/channel.routes');
const dmRoutes = require('./dm/dm.routes');
const announcementRoutes = require('./announcements/announcement.routes');
// Re-using the existing comments route or extending it if needed
const commentRoutes = require('../comment/comment.routes');

router.use('/channels', channelRoutes);
router.use('/dm', dmRoutes);
router.use('/announcements', announcementRoutes);
router.use('/comments', commentRoutes);

module.exports = router;
