const express = require('express');
const router = express.Router();
const dmController = require('./dm.controller');
const { protect } = require('../../../middlewares/auth.middleware');
const { tenantGuard } = require('../../../middlewares/tenant.middleware');
const validate = require('../../../middlewares/validate.middleware');
const {
    getOrCreateConversationSchema,
    conversationIdParamSchema,
    sendDirectMessageSchema,
    getDirectMessagesSchema
} = require('../communication.schemas');

router.use(protect, tenantGuard);

router.get('/', dmController.getConversations);
router.post('/user/:userId', validate(getOrCreateConversationSchema), dmController.getOrCreateConversation);
router.get('/:conversationId/messages', validate(getDirectMessagesSchema), dmController.getDirectMessages);
router.post('/:conversationId/messages', validate(sendDirectMessageSchema), dmController.sendDirectMessage);

module.exports = router;
