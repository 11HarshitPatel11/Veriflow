const Announcement = require('./announcement.model');
const { getIo } = require('../../../socket');

exports.createAnnouncement = async (req, res) => {
    try {
        const { title, content, priority, isPinned } = req.body;
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;

        const userRole = req.user.role?.toLowerCase() || req.user.organizations?.[0]?.role?.toLowerCase();
        
        // Ensure user is an admin or has proper role to announce
        if (userRole !== 'admin' && userRole !== 'owner') {
            return res.status(403).json({ message: 'Only admins can post announcements' });
        }

        const announcement = new Announcement({
            orgId,
            title,
            content,
            priority,
            isPinned,
            createdBy: req.user.id
        });

        await announcement.save();
        await announcement.populate('createdBy', 'name avatar');

        const io = getIo();
        io.to(`org_${orgId}`).emit('new_announcement', announcement);

        res.status(201).json(announcement);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getAnnouncements = async (req, res) => {
    try {
        const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
        const announcements = await Announcement.find({ orgId })
            .populate('createdBy', 'name avatar')
            .sort({ isPinned: -1, createdAt: -1 });

        res.status(200).json(announcements);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
