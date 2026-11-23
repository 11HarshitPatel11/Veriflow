const mongoose = require('mongoose');

const tenantGuard = (req, res, next) => {
    const orgId = req.headers['x-org-id'];

    if (!orgId || typeof orgId !== 'string') {
        return res.status(403).json({ message: 'Organization ID is required in headers (x-org-id)' });
    }

    if (!mongoose.Types.ObjectId.isValid(orgId)) {
        return res.status(403).json({ message: 'Invalid organization ID format' });
    }

    if (!req.user || !Array.isArray(req.user.organizations)) {
        return res.status(403).json({ message: 'Not authorized or no organizations found' });
    }

    const userOrg = req.user.organizations.find(o => {
        const id = o.orgId?._id ? o.orgId._id.toString() : o.orgId?.toString();
        return id === orgId;
    });

    if (!userOrg) {
        return res.status(403).json({ message: 'You do not belong to this organization' });
    }

    req.orgId = orgId;
    req.userRole = userOrg.role;
    next();
};

module.exports = { tenantGuard };
