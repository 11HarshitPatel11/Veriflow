const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('./user.model');
const Session = require('./session.model');
const Organization = require('../organization/organization.model');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');
const {
    sendPasswordResetEmail,
    sendVerificationEmail,
    sendNewDeviceLoginEmail,
    sendPasswordChangedEmail,
    sendRegistrationAttemptEmail
} = require('../../services/email.service');
const { logSecurityEvent } = require('../audit/audit.service');
const {
    COOKIE_NAME,
    LEGACY_COOKIE_NAME,
    hashToken,
    generateAccessToken,
    createSession,
    rotateSession,
    setRefreshCookie,
    clearRefreshCookie,
    verifyCsrf,
    invalidateSessionCache,
    clearSessionCache
} = require('./token.service');

const {
    checkAccountLockout,
    recordFailedLogin,
    recordSuccessfulLogin,
    unlockAccount
} = require('./lockout.service');

// Precomputed hash to equalize timing against timing attacks on unknown email logins
const DUMMY_HASH = bcrypt.hashSync('orbit_timing_attack_mitigation_token', 10);

const register = async (req, res, next) => {
    const { name, email, password } = req.body;

    try {
        const userExists = await User.findOne({ email });
        if (userExists) {
            // Anti-enumeration: notify existing owner via email, log security audit,
            // equalize timing, and return the identical response shape & status (201)
            // without mutating the existing user.
            const ip = req.ip || req.connection?.remoteAddress || '';
            try {
                await sendRegistrationAttemptEmail(userExists.email, {
                    name: userExists.name,
                    time: new Date().toUTCString(),
                    ip
                });
            } catch (emailErr) {
                logger.warn(`Failed to dispatch registration attempt email: ${emailErr.message}`);
            }

            await logSecurityEvent({
                action: 'REGISTRATION_ATTEMPT_EXISTING_EMAIL',
                entityType: 'AUTH',
                details: { email },
                req
            });

            await bcrypt.compare(password, DUMMY_HASH);

            const dummyId = new mongoose.Types.ObjectId();
            const dummySid = new mongoose.Types.ObjectId();
            return res.status(201).json({
                _id: dummyId,
                name,
                email,
                emailVerifiedAt: null,
                organizations: [],
                token: generateAccessToken(dummyId, dummySid)
            });
        }

        const rawVerificationToken = crypto.randomBytes(32).toString('hex');
        const emailVerificationToken = crypto.createHash('sha256').update(rawVerificationToken).digest('hex');
        const emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

        const user = await User.create({
            name,
            email,
            password,
            emailVerifiedAt: null,
            emailVerificationToken,
            emailVerificationExpires,
            organizations: []
        });

        // Queue verification email asynchronously
        try {
            await sendVerificationEmail(user.email, { name: user.name, token: rawVerificationToken });
        } catch (emailErr) {
            logger.error(`Failed to send verification email on register: ${emailErr.message}`);
        }

        const populatedUser = await User.findById(user._id).populate('organizations.orgId');
        const { session, rawRefreshToken } = await createSession(populatedUser._id, req);
        setRefreshCookie(res, rawRefreshToken);

        res.status(201).json({
            _id: populatedUser._id,
            name: populatedUser.name,
            email: populatedUser.email,
            emailVerifiedAt: populatedUser.emailVerifiedAt,
            organizations: populatedUser.organizations,
            token: generateAccessToken(populatedUser._id, session._id)
        });

    } catch (error) {
        if (error.code === 11000) {
            return next(new AppError('Organization name taken', 409, 'CONFLICT'));
        }
        logger.error(`Registration Error: ${error.message}`);
        next(error);
    }
};

const login = async (req, res, next) => {
    const { email, password } = req.body;

    try {
        if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
            await bcrypt.compare(password || 'dummy', DUMMY_HASH);
            return next(new AppError('Invalid email or password', 401, 'UNAUTHORIZED'));
        }

        // Account lockout check
        const { isLocked } = await checkAccountLockout(email);
        if (isLocked) {
            await bcrypt.compare(password, DUMMY_HASH);
            await logSecurityEvent({ action: 'ACCOUNT_LOCKED', entityType: 'AUTH', details: { email }, req });
            return next(new AppError('Too many failed login attempts. Account temporarily locked for 15 minutes.', 429, 'ACCOUNT_LOCKED'));
        }

        const user = await User.findOne({ email }).select('+password').populate('organizations.orgId');
        
        let isMatch = false;
        if (user) {
            isMatch = await user.comparePassword(password);
        } else {
            // Equalize timing for unknown users to prevent user enumeration
            await bcrypt.compare(password, DUMMY_HASH);
        }

        if (isMatch) {
            await recordSuccessfulLogin(email);

            // New-device login check
            const userAgent = req.headers['user-agent'] || '';
            const ip = req.ip || req.connection?.remoteAddress || '';
            const ipPrefix = ip.includes('.') ? ip.split('.').slice(0, 3).join('.') : ip;
            const priorSessions = await Session.countDocuments({
                userId: user._id,
                userAgent,
                ip: { $regex: `^${ipPrefix}` }
            });

            if (priorSessions === 0) {
                try {
                    await sendNewDeviceLoginEmail(user.email, {
                        name: user.name,
                        userAgent,
                        ip,
                        time: new Date().toUTCString()
                    });
                } catch (emailErr) {
                    logger.warn(`Failed to dispatch new device login email: ${emailErr.message}`);
                }
            }

            const { session, rawRefreshToken } = await createSession(user._id, req);
            setRefreshCookie(res, rawRefreshToken);

            await logSecurityEvent({ action: 'LOGIN_SUCCESS', entityType: 'AUTH', actorId: user._id, req });

            res.json({
                _id: user._id,
                name: user.name,
                email: user.email,
                emailVerifiedAt: user.emailVerifiedAt,
                organizations: user.organizations,
                token: generateAccessToken(user._id, session._id)
            });
        } else {
            await recordFailedLogin(email);
            await logSecurityEvent({ action: 'LOGIN_FAILURE', entityType: 'AUTH', details: { email }, req });
            return next(new AppError('Invalid email or password', 401, 'UNAUTHORIZED'));
        }
    } catch (error) {
        next(error);
    }
};

const getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).populate('organizations.orgId');
        if (user) {
            res.json(user);
        } else {
            return next(new AppError('User not found', 404, 'NOT_FOUND'));
        }
    } catch (error) {
        next(error);
    }
};

const updateProfile = async (req, res, next) => {
    try {
        const { name, delegatedTo, delegationActive } = req.body;
        
        let updateData = {};
        if (name !== undefined) updateData.name = name;
        if (delegatedTo !== undefined) updateData.delegatedTo = delegatedTo;
        if (delegationActive !== undefined) updateData.delegationActive = delegationActive;

        const user = await User.findByIdAndUpdate(
            req.user._id,
            updateData,
            { new: true, runValidators: true }
        ).populate('organizations.orgId').populate('delegatedTo', 'name email');
        
        res.json(user);
    } catch (error) {
        next(error);
    }
};

const getOrgUsers = async (req, res, next) => {
    try {
        const orgId = req.orgId;
        const users = await User.find({ "organizations.orgId": orgId })
            .select('name email _id')
            .sort({ name: 1 });
        res.json(users);
    } catch (error) {
        next(error);
    }
};

const forgotPassword = async (req, res, next) => {
    try {
        const user = await User.findOne({ email: req.body.email });
        if (user) {
            const resetToken = crypto.randomBytes(32).toString('hex');
            user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
            user.resetPasswordExpire = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

            await user.save({ validateBeforeSave: false });

            try {
                await sendPasswordResetEmail(user.email, user, resetToken);
            } catch (err) {
                logger.error(`Error sending password reset email: ${err.message}`);
            }
        }

        // Generic response always to prevent account enumeration
        res.status(200).json({
            success: true,
            message: 'If an account exists with this email, a password reset link has been sent.'
        });
    } catch (error) {
        next(error);
    }
};

const resetPassword = async (req, res, next) => {
    try {
        const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpire: { $gt: Date.now() }
        });

        if (!user) {
            return next(new AppError('Token is invalid or has expired', 400, 'INVALID_OR_EXPIRED_RESET_TOKEN'));
        }

        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        // Unlock account lockout
        await unlockAccount(user.email);

        // Security requirement: Successful reset revokes ALL sessions
        await Session.updateMany(
            { userId: user._id, revokedAt: null },
            { $set: { revokedAt: new Date() } }
        );
        clearSessionCache();
        clearRefreshCookie(res);

        await logSecurityEvent({ action: 'PASSWORD_RESET', entityType: 'AUTH', actorId: user._id, req });

        res.status(200).json({
            success: true,
            message: 'Password reset successful. Please log in with your new password.'
        });
    } catch (error) {
        next(error);
    }
};

const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user._id).select('+password');

        if (!user) {
            return next(new AppError('User not found', 404, 'NOT_FOUND'));
        }

        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return next(new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS'));
        }

        user.password = newPassword;
        await user.save();

        // Revoke all other sessions for this user, keep current session active
        if (req.sid) {
            await Session.updateMany(
                { userId: user._id, _id: { $ne: req.sid }, revokedAt: null },
                { $set: { revokedAt: new Date() } }
            );
        } else {
            await Session.updateMany(
                { userId: user._id, revokedAt: null },
                { $set: { revokedAt: new Date() } }
            );
        }

        await logSecurityEvent({ action: 'PASSWORD_CHANGED', entityType: 'AUTH', actorId: user._id, req });

        try {
            await sendPasswordChangedEmail(user.email, {
                name: user.name,
                time: new Date().toUTCString(),
                ip: req.ip || req.connection?.remoteAddress
            });
        } catch (emailErr) {
            logger.warn(`Failed to dispatch password changed email: ${emailErr.message}`);
        }

        res.status(200).json({
            success: true,
            message: 'Password changed successfully. All other sessions have been logged out.'
        });
    } catch (error) {
        next(error);
    }
};

const refresh = async (req, res, next) => {
    try {
        if (!verifyCsrf(req)) {
            return next(new AppError('CSRF protection check failed', 403, 'CSRF_PROTECTION_FAILED'));
        }

        const rawToken = req.cookies?.[COOKIE_NAME] || req.cookies?.[LEGACY_COOKIE_NAME];
        if (!rawToken) {
            return next(new AppError('No refresh token provided', 401, 'NO_REFRESH_TOKEN'));
        }

        const tokenHash = hashToken(rawToken);
        const session = await Session.findOne({ tokenHash });

        if (!session) {
            clearRefreshCookie(res);
            return next(new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN'));
        }

        // Reuse Detection: If presenting an already revoked or replaced token, revoke entire family
        if (session.revokedAt || session.replacedBy) {
            logger.warn(`[Auth:Security] Refresh token reuse detected for session family ${session.familyId}, user ${session.userId}`);
            await Session.updateMany(
                { familyId: session.familyId, revokedAt: null },
                { $set: { revokedAt: new Date() } }
            );
            clearRefreshCookie(res);
            await logSecurityEvent({ action: 'REFRESH_REUSE_DETECTED', entityType: 'SESSION', details: { familyId: session.familyId }, req });
            return next(new AppError('Refresh token reuse detected. All sessions revoked for security.', 401, 'REFRESH_TOKEN_REUSE_DETECTED'));
        }

        // Expiry check
        if (session.expiresAt < new Date()) {
            session.revokedAt = new Date();
            await session.save();
            clearRefreshCookie(res);
            return next(new AppError('Refresh token expired', 401, 'REFRESH_TOKEN_EXPIRED'));
        }

        // Rotate session
        const { newSession, rawRefreshToken } = await rotateSession(session, req);
        setRefreshCookie(res, rawRefreshToken);

        // Backward compatibility: If client sent legacy cookie, clear it so client smoothly migrates to new cookie
        if (req.cookies?.[LEGACY_COOKIE_NAME]) {
            const isProd = process.env.NODE_ENV === 'production';
            res.clearCookie(LEGACY_COOKIE_NAME, {
                httpOnly: true,
                secure: isProd,
                sameSite: 'lax',
                path: '/api/auth'
            });
        }

        const user = await User.findById(session.userId).populate('organizations.orgId');
        if (!user || !user.isActive) {
            clearRefreshCookie(res);
            return next(new AppError('User inactive or not found', 401, 'UNAUTHORIZED'));
        }

        const accessToken = generateAccessToken(user._id, newSession._id);

        res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            organizations: user.organizations,
            token: accessToken,
            user
        });
    } catch (error) {
        next(error);
    }
};

const logout = async (req, res, next) => {
    try {
        if (!verifyCsrf(req)) {
            return next(new AppError('CSRF protection check failed', 403, 'CSRF_PROTECTION_FAILED'));
        }

        const sid = req.sid;
        if (sid) {
            await Session.findByIdAndUpdate(sid, { revokedAt: new Date() });
            invalidateSessionCache(sid);
        }

        const rawToken = req.cookies?.[COOKIE_NAME] || req.cookies?.[LEGACY_COOKIE_NAME];
        if (rawToken) {
            const tokenHash = hashToken(rawToken);
            const session = await Session.findOne({ tokenHash });
            if (session && !session.revokedAt) {
                session.revokedAt = new Date();
                await session.save();
                invalidateSessionCache(session._id);
            }
        }

        clearRefreshCookie(res);
        res.json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
        next(error);
    }
};

const logoutAll = async (req, res, next) => {
    try {
        if (!verifyCsrf(req)) {
            return next(new AppError('CSRF protection check failed', 403, 'CSRF_PROTECTION_FAILED'));
        }

        if (!req.user?._id) {
            return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
        }

        const keepCurrent = req.query?.keepCurrent === 'true' || req.body?.keepCurrent === true;
        const filter = { userId: req.user._id, revokedAt: null };
        if (keepCurrent && req.sid) {
            filter._id = { $ne: req.sid };
        }

        await Session.updateMany(
            filter,
            { $set: { revokedAt: new Date() } }
        );
        clearSessionCache();

        if (!keepCurrent) {
            clearRefreshCookie(res);
        }

        await logSecurityEvent({ action: 'LOGOUT_ALL', entityType: 'SESSION', actorId: req.user._id, req });

        res.json({ success: true, message: keepCurrent ? 'Logged out of all other sessions' : 'Logged out of all sessions' });
    } catch (error) {
        next(error);
    }
};

const getSessions = async (req, res, next) => {
    try {
        const sessions = await Session.find({
            userId: req.user._id,
            revokedAt: null,
            expiresAt: { $gt: new Date() }
        }).sort({ lastUsedAt: -1 });

        const currentSid = req.sid?.toString();

        const formatted = sessions.map(s => ({
            id: s._id.toString(),
            userAgent: s.userAgent || 'Unknown device',
            ip: s.ip || 'Unknown IP',
            createdAt: s.createdAt,
            lastUsedAt: s.lastUsedAt,
            isCurrent: s._id.toString() === currentSid
        }));

        res.json(formatted);
    } catch (error) {
        next(error);
    }
};

const revokeSession = async (req, res, next) => {
    try {
        const { id } = req.params;
        const session = await Session.findOneAndUpdate(
            { _id: id, userId: req.user._id, revokedAt: null },
            { $set: { revokedAt: new Date() } },
            { new: true }
        );

        if (!session) {
            return next(new AppError('Session not found or already revoked', 404, 'NOT_FOUND'));
        }

        invalidateSessionCache(id);

        await logSecurityEvent({ action: 'SESSION_REVOKED', entityType: 'SESSION', actorId: req.user._id, entityId: session._id, req });

        res.json({ success: true, message: 'Session revoked successfully' });
    } catch (error) {
        next(error);
    }
};

const verifyEmail = async (req, res, next) => {
    try {
        const { token } = req.body;
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

        const user = await User.findOne({
            emailVerificationToken: tokenHash,
            emailVerificationExpires: { $gt: new Date() }
        });

        if (!user) {
            return next(new AppError('Invalid or expired verification token', 400, 'INVALID_OR_EXPIRED_VERIFICATION_TOKEN'));
        }

        user.emailVerifiedAt = new Date();
        user.emailVerificationToken = undefined;
        user.emailVerificationExpires = undefined;
        await user.save();

        await logSecurityEvent({ action: 'EMAIL_VERIFIED', entityType: 'AUTH', actorId: user._id, req });

        res.status(200).json({
            success: true,
            message: 'Email verified successfully',
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                emailVerifiedAt: user.emailVerifiedAt
            }
        });
    } catch (error) {
        next(error);
    }
};

const resendVerification = async (req, res, next) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });

        if (user && !user.emailVerifiedAt) {
            const rawToken = crypto.randomBytes(32).toString('hex');
            user.emailVerificationToken = crypto.createHash('sha256').update(rawToken).digest('hex');
            user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
            await user.save();

            try {
                await sendVerificationEmail(user.email, { name: user.name, token: rawToken });
            } catch (err) {
                logger.error(`Failed to send verification email: ${err.message}`);
            }
        }

        // Generic response always (no user enumeration)
        res.status(200).json({
            success: true,
            message: 'If an unverified account exists with this email, a verification link has been sent.'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    register,
    login,
    getMe,
    updateProfile,
    getOrgUsers,
    forgotPassword,
    resetPassword,
    refresh,
    logout,
    logoutAll,
    getSessions,
    revokeSession,
    verifyEmail,
    resendVerification,
    changePassword
};
