const mongoose = require('mongoose');

const sendForbidden = (res, req, message, code = 'FORBIDDEN') => {
    return res.status(403).json({
        success: false,
        message,
        error: {
            code,
            message,
            requestId: req.id || req.headers?.['x-request-id'] || null
        }
    });
};

const tenantGuard = (req, res, next) => {
    const orgId = req.headers['x-org-id'];

    if (!orgId || typeof orgId !== 'string') {
        return sendForbidden(res, req, 'Organization ID is required in headers (x-org-id)');
    }

    if (!mongoose.Types.ObjectId.isValid(orgId)) {
        return sendForbidden(res, req, 'Invalid organization ID format');
    }

    if (!req.user || !Array.isArray(req.user.organizations)) {
        return sendForbidden(res, req, 'Not authorized or no organizations found', 'UNAUTHORIZED');
    }

    const userOrg = req.user.organizations.find(o => {
        const id = o.orgId?._id ? o.orgId._id.toString() : o.orgId?.toString();
        return id === orgId;
    });

    if (!userOrg) {
        return sendForbidden(res, req, 'You do not belong to this organization');
    }

    // Reject mismatched URL orgId parameter if present in route params
    if (req.params && req.params.orgId && req.params.orgId.toString() !== orgId) {
        return sendForbidden(res, req, 'URL orgId parameter does not match active x-org-id header');
    }

    req.orgId = orgId;
    req.userRole = userOrg.role;
    next();
};

module.exports = { tenantGuard };
