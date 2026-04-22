const express = require('express');
const router = express.Router();
const channelController = require('./channel.controller');
const { protect } = require('../../../middlewares/auth.middleware');

router.use(protect); // Ensure user is logged in for all channel routes

router.route('/')
    .post(channelController.createChannel)
    .get(channelController.getChannels);

router.post('/:channelId/join', channelController.joinChannel);

router.route('/:channelId/messages')
    .get(channelController.getMessages)
    .post(channelController.sendMessage);

module.exports = router;
