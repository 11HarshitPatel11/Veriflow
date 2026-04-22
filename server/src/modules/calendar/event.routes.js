const express = require('express');
const router = express.Router();
const eventController = require('./event.controller');
const { protect } = require('../../middlewares/auth.middleware');

router.use(protect);

router.post('/', eventController.createEvent);
router.get('/', eventController.getEvents);
router.put('/:id/status', eventController.updateEventStatus);
router.delete('/:id', eventController.deleteEvent);

module.exports = router;
