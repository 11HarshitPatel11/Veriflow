const Notification = require('./notification.model');

const getMyNotifications = async (req, res) => {
    try {
        const query = { userId: req.user._id };
        const orgId = req.headers['x-org-id'];
        if (orgId) {
            const isMember = req.user.organizations?.some(o => {
                const id = o.orgId?._id ? o.orgId._id.toString() : o.orgId?.toString();
                return id === orgId;
            });
            if (!isMember) {
                return res.status(403).json({ message: 'You do not belong to this organization' });
            }
            query.orgId = orgId;
        }

        const notifications = await Notification.find(query)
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
        const query = { userId: req.user._id, isRead: false };
        const orgId = req.headers['x-org-id'];
        if (orgId) {
            const isMember = req.user.organizations?.some(o => {
                const id = o.orgId?._id ? o.orgId._id.toString() : o.orgId?.toString();
                return id === orgId;
            });
            if (!isMember) {
                return res.status(403).json({ message: 'You do not belong to this organization' });
            }
            query.orgId = orgId;
        }

        await Notification.updateMany(
            query,
            { $set: { isRead: true } }
        );
        res.json({ message: 'All marked as read' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getMyNotifications, markAsRead, markAllAsRead };
