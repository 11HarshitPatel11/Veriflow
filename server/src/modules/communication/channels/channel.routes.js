const express = require('express');
const router = express.Router();
const channelController = require('./channel.controller');
const { protect } = require('../../../middlewares/auth.middleware');
const { tenantGuard } = require('../../../middlewares/tenant.middleware');
const validate = require('../../../middlewares/validate.middleware');
const {
    createChannelSchema,
    channelIdParamSchema,
    sendChannelMessageSchema,
    getChannelMessagesSchema
} = require('../communication.schemas');

router.use(protect, tenantGuard);

router.route('/')
    .post(validate(createChannelSchema), channelController.createChannel)
    .get(channelController.getChannels);

router.post('/:channelId/join', validate(channelIdParamSchema), channelController.joinChannel);

router.route('/:channelId/messages')
    .get(validate(getChannelMessagesSchema), channelController.getMessages)
    .post(validate(sendChannelMessageSchema), channelController.sendMessage);

module.exports = router;
