const jwt = require('jsonwebtoken');
const User = require('../modules/auth/user.model');
const { tenantGuard } = require('./tenant.middleware');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        const err = new Error('Not authorized, no token');
        err.statusCode = 401;
        err.code = 'UNAUTHORIZED';
        return next(err);
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user || !req.user.isActive) {
            const err = new Error('User not found or inactive');
            err.statusCode = 401;
            err.code = 'UNAUTHORIZED';
            return next(err);
        }

        next();
    } catch (error) {
        const err = new Error('Not authorized, token failed');
        err.statusCode = 401;
        err.code = 'UNAUTHORIZED';
        return next(err);
    }
};

const restrictTo = (...roles) => {
    return (req, res, next) => {
        const checkRole = () => {
            if (!roles.includes(req.userRole)) {
                const message = 'You do not have permission to perform this action';
                return res.status(403).json({
                    success: false,
                    message,
                    error: {
                        code: 'FORBIDDEN',
                        message,
                        requestId: req.id || req.headers?.['x-request-id'] || null
                    }
                });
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
