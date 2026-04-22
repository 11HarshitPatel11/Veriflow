const Notification = require('./notification.model');

const getMyNotifications = async (req, res) => {
    try {
        const orgId = req.headers['x-org-id'];
        if (!orgId) return res.status(400).json({ message: 'Missing org_id' });

        const notifications = await Notification.find({ userId: req.user._id, orgId })
            .sort({ createdAt: -1 })
            .limit(50);
        res.json(notifications);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id },
            { isRead: true },
            { new: true }
        );
        if (!notification) return res.status(404).json({ message: 'Not found' });
        res.json(notification);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const markAllAsRead = async (req, res) => {
    try {
        const orgId = req.headers['x-org-id'];
        if (!orgId) return res.status(400).json({ message: 'Missing org_id' });

        await Notification.updateMany(
            { userId: req.user._id, orgId, isRead: false },
            { $set: { isRead: true } }
        );
        res.json({ message: 'All marked as read' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getMyNotifications, markAsRead, markAllAsRead };
