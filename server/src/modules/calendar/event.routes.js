const express = require('express');
const router = express.Router();
const eventController = require('./event.controller');
const { protect } = require('../../middlewares/auth.middleware');
const { tenantGuard } = require('../../middlewares/tenant.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
    createEventSchema,
    getEventsSchema,
    updateEventStatusSchema,
    deleteEventSchema
} = require('./event.schemas');

router.use(protect, tenantGuard);

router.post('/', validate(createEventSchema), eventController.createEvent);
router.get('/', validate(getEventsSchema), eventController.getEvents);
router.put('/:id/status', validate(updateEventStatusSchema), eventController.updateEventStatus);
router.delete('/:id', validate(deleteEventSchema), eventController.deleteEvent);

module.exports = router;
