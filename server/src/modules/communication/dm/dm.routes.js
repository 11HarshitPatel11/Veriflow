const express = require('express');
const router = express.Router();
const dmController = require('./dm.controller');
const { protect } = require('../../../middlewares/auth.middleware');
const { tenantGuard } = require('../../../middlewares/tenant.middleware');

router.use(protect, tenantGuard);

router.get('/', dmController.getConversations);
router.post('/user/:userId', dmController.getOrCreateConversation);
router.get('/:conversationId/messages', dmController.getDirectMessages);
router.post('/:conversationId/messages', dmController.sendDirectMessage);

module.exports = router;
