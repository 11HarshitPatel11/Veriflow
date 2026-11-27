const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

const tenantGuard = (req, res, next) => {
    const orgId = req.headers['x-org-id'];

    if (!orgId || typeof orgId !== 'string') {
        return next(new AppError('Organization ID is required in headers (x-org-id)', 403, 'FORBIDDEN'));
    }

    if (!mongoose.Types.ObjectId.isValid(orgId)) {
        return next(new AppError('Invalid organization ID format', 403, 'FORBIDDEN'));
    }

    if (!req.user || !Array.isArray(req.user.organizations)) {
        return next(new AppError('Not authorized or no organizations found', 403, 'UNAUTHORIZED'));
    }

    const userOrg = req.user.organizations.find(o => {
        const id = o.orgId?._id ? o.orgId._id.toString() : o.orgId?.toString();
        return id === orgId;
    });

    if (!userOrg) {
        return next(new AppError('You do not belong to this organization', 403, 'FORBIDDEN'));
    }

    // Reject mismatched URL orgId parameter if present in route params
    if (req.params && req.params.orgId && req.params.orgId.toString() !== orgId) {
        return next(new AppError('URL orgId parameter does not match active x-org-id header', 403, 'FORBIDDEN'));
    }

    req.orgId = orgId;
    req.userRole = userOrg.role;
    next();
};

module.exports = { tenantGuard };
