const jwt = require('jsonwebtoken');
const User = require('../modules/auth/user.model');
const { tenantGuard } = require('./tenant.middleware');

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
        res.status(401).json({ message: 'Not authorized, token failed' });
    }
};

const restrictTo = (...roles) => {
    return (req, res, next) => {
        const checkRole = () => {
            if (!roles.includes(req.userRole)) {
                return res.status(403).json({ message: 'You do not have permission to perform this action' });
            }
            next();
        };

        if (req.orgId && req.userRole) {
            checkRole();
        } else {
            tenantGuard(req, res, (err) => {
                if (err) return next(err);
                checkRole();
            });
        }
    };
};

module.exports = { protect, restrictTo };
