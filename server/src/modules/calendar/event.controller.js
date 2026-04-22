const Event = require('./event.model');

exports.createEvent = async (req, res) => {
    try {
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
        if (!orgId) return res.status(400).json({ message: 'Organization ID missing' });

        const {
            title, description, type, startTime, endTime, timezone,
            attendees, meetingLink, location, recurrence, reminders, visibility
        } = req.body;

        // Basic validation
        if (new Date(endTime) <= new Date(startTime)) {
            return res.status(400).json({ message: 'End time must be after start time' });
        }

        // Conflict Detection (Simple)
        const myConflicts = await Event.find({
            orgId,
            'attendees.user': req.user.id,
            status: 'scheduled',
            $or: [
                { startTime: { $lt: endTime, $gte: startTime } },
                { endTime: { $gt: startTime, $lte: endTime } }
            ]
        });

        const newEvent = new Event({
            orgId,
            title,
            description,
            type,
            startTime,
            endTime,
            timezone,
            createdBy: req.user.id,
            attendees: attendees ? attendees.map(id => ({ user: id, status: id === req.user.id ? 'accepted' : 'pending' })) : [{ user: req.user.id, status: 'accepted' }],
            meetingLink,
            location,
            recurrence,
            reminders,
            visibility
        });

        await newEvent.save();
        await newEvent.populate('createdBy', 'name email avatar');
        await newEvent.populate('attendees.user', 'name email avatar');

        res.status(201).json({
            event: newEvent,
            warning: myConflicts.length > 0 ? "You have a conflicting event during this time." : null
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getEvents = async (req, res) => {
    try {
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
        const { start, end } = req.query; // optional date filters

        let query = { orgId };

        // Access control:
        // User can see public/org events, or events they are invited to, or events they created
        query.$or = [
            { visibility: 'org' },
            { 'attendees.user': req.user.id },
            { createdBy: req.user.id }
        ];

        if (start && end) {
            query.startTime = { $gte: new Date(start) };
            query.endTime = { $lte: new Date(end) };
        }

        const events = await Event.find(query)
            .populate('createdBy', 'name email avatar')
            .populate('attendees.user', 'name email avatar')
            .sort({ startTime: 1 });

        res.status(200).json(events);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.updateEventStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body; // pending, accepted, declined, tentative
        
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;

        const event = await Event.findOne({ _id: id, orgId });
        if (!event) return res.status(404).json({ message: 'Event not found' });

        const attendee = event.attendees.find(a => a.user.toString() === req.user.id);
        if (!attendee) return res.status(403).json({ message: 'You are not invited to this event' });

        attendee.status = status;
        await event.save();
        await event.populate('createdBy', 'name email avatar');
        await event.populate('attendees.user', 'name email avatar');

        res.status(200).json(event);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.deleteEvent = async (req, res) => {
    try {
        const { id } = req.params;
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;

        const event = await Event.findOne({ _id: id, orgId });
        if (!event) return res.status(404).json({ message: 'Event not found' });

        if (event.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
             return res.status(403).json({ message: 'Not authorized to delete this event' });
        }

        await event.deleteOne();
        res.status(200).json({ message: 'Event deleted successfully', id });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
