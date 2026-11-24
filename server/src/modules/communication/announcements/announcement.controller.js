const Announcement = require('./announcement.model');
const { getIo } = require('../../../socket');

exports.createAnnouncement = async (req, res) => {
    try {
        const { title, content, priority, isPinned } = req.body;
        const orgId = req.orgId;

        let normalizedPriority = 'normal';
        if (priority) {
            const p = priority.toLowerCase();
            if (p === 'urgent' || p === 'high') normalizedPriority = 'urgent';
            else if (p === 'important' || p === 'medium') normalizedPriority = 'important';
            else normalizedPriority = 'normal';
        }

        const announcement = new Announcement({
            orgId,
            title,
            content,
            priority: normalizedPriority,
            isPinned,
            createdBy: req.user.id
        });

        await announcement.save();
        await announcement.populate('createdBy', 'name avatar');

        try {
            const io = getIo();
            io.to(`org_${orgId}`).emit('new_announcement', announcement);
        } catch (socketErr) {
            // Ignore socket broadcast error if socket not connected
        }

        res.status(201).json(announcement);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getAnnouncements = async (req, res) => {
    try {
        const orgId = req.orgId;
        const announcements = await Announcement.find({ orgId })
            .populate('createdBy', 'name avatar')
            .sort({ isPinned: -1, createdAt: -1 });

        res.status(200).json(announcements);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
