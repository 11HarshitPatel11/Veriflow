const jwt = require('jsonwebtoken');
const User = require('../modules/auth/user.model');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user || !req.user.isActive) {
            return res.status(401).json({ message: 'User not found or inactive' });
        }

        next();
    } catch (error) {
        console.error(error);
        res.status(401).json({ message: 'Not authorized, token failed' });
    }
};

const restrictTo = (...roles) => {
    return (req, res, next) => {
        const orgId = req.headers['x-org-id'] || req.query.orgId || req.body.orgId;

        if (!orgId) {
            return res.status(400).json({ message: 'Organization ID is required in headers (x-org-id)' });
        }

        const userOrg = req.user.organizations.find(o => o.orgId.toString() === orgId.toString());

        if (!userOrg) {
            return res.status(403).json({ message: 'You do not belong to this organization' });
        }

        if (!roles.includes(userOrg.role)) {
            return res.status(403).json({ message: 'You do not have permission to perform this action' });
        }

        // Attach org information to req for convenience
        req.orgId = orgId;
        req.userRole = userOrg.role;
        next();
    };
};

module.exports = { protect, restrictTo };
