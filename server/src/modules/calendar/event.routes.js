const express = require('express');
const router = express.Router();
const eventController = require('./event.controller');
const { protect } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');

router.use(protect, tenantGuard);

router.post('/', eventController.createEvent);
router.get('/', eventController.getEvents);
router.put('/:id/status', eventController.updateEventStatus);
router.delete('/:id', eventController.deleteEvent);

module.exports = router;
