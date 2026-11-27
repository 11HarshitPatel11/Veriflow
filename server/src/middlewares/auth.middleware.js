const jwt = require('jsonwebtoken');
const User = require('../modules/auth/user.model');
const { tenantGuard } = require('./tenant.middleware');
const AppError = require('../utils/AppError');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return next(new AppError('Not authorized, no token', 401, 'UNAUTHORIZED'));
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user || !req.user.isActive) {
            return next(new AppError('User not found or inactive', 401, 'UNAUTHORIZED'));
        }

        next();
    } catch (error) {
        return next(new AppError('Not authorized, token failed', 401, 'UNAUTHORIZED'));
    }
};

const restrictTo = (...roles) => {
    return (req, res, next) => {
        const checkRole = () => {
            if (!roles.includes(req.userRole)) {
                return next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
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
