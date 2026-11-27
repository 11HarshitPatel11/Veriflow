const { getRedisClient, isRedisAvailable } = require('../../config/redis');
const User = require('./user.model');
const logger = require('../../utils/logger');
const { logSecurityEvent } = require('../audit/audit.service');

const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_SEC = 15 * 60; // 15 minutes

const getKeys = (email) => {
    const clean = (email || '').toLowerCase().trim();
    return {
        failsKey: `login_fails:${clean}`,
        lockoutKey: `lockout:${clean}`,
        cleanEmail: clean
    };
};

const checkAccountLockout = async (email) => {
    if (!email) return { isLocked: false };
    const { failsKey, lockoutKey, cleanEmail } = getKeys(email);
    const client = getRedisClient();

    // 1. Try Redis first
    if (client && isRedisAvailable()) {
        try {
            const ttl = await client.ttl(lockoutKey);
            if (ttl > 0) {
                return { isLocked: true, remainingSeconds: ttl };
            }
        } catch (err) {
            logger.warn(`[Lockout] Redis check failed, falling back to Mongo: ${err.message}`);
        }
    }

    // 2. Fallback to MongoDB
    try {
        const user = await User.findOne({ email: cleanEmail }).select('lockoutUntil');
        if (user && user.lockoutUntil && user.lockoutUntil > new Date()) {
            const remaining = Math.ceil((user.lockoutUntil.getTime() - Date.now()) / 1000);
            return { isLocked: true, remainingSeconds: remaining };
        }
    } catch (err) {
        logger.error(`[Lockout] Mongo check failed: ${err.message}`);
    }

    return { isLocked: false };
};

const recordFailedLogin = async (email) => {
    if (!email) return;
    const { failsKey, lockoutKey, cleanEmail } = getKeys(email);
    const client = getRedisClient();
    let currentAttempts = 0;

    // 1. Record in Redis
    if (client && isRedisAvailable()) {
        try {
            currentAttempts = await client.incr(failsKey);
            if (currentAttempts === 1) {
                await client.expire(failsKey, LOCKOUT_DURATION_SEC);
            }
            if (currentAttempts >= MAX_ATTEMPTS) {
                await client.set(lockoutKey, '1', 'EX', LOCKOUT_DURATION_SEC);
                logger.warn(`[Lockout:Redis] Account ${cleanEmail} locked out for 15 minutes after ${currentAttempts} failed attempts`);
            }
        } catch (err) {
            logger.warn(`[Lockout] Redis record failed, fallback to Mongo: ${err.message}`);
        }
    }

    // 2. Record in MongoDB
    try {
        const user = await User.findOne({ email: cleanEmail });
        if (user) {
            user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
            if (user.failedLoginAttempts >= MAX_ATTEMPTS || currentAttempts >= MAX_ATTEMPTS) {
                user.lockoutUntil = new Date(Date.now() + LOCKOUT_DURATION_SEC * 1000);
                logger.warn(`[Lockout:Mongo] Account ${cleanEmail} locked out until ${user.lockoutUntil}`);
                await logSecurityEvent({
                    action: 'ACCOUNT_LOCKED',
                    entityType: 'AUTH',
                    actorId: user._id,
                    details: { email: cleanEmail, reason: 'Exceeded maximum failed login attempts' }
                });
            }
            await user.save({ validateBeforeSave: false });
        }
    } catch (err) {
        logger.error(`[Lockout] Failed to update Mongo failed attempts: ${err.message}`);
    }
};

const recordSuccessfulLogin = async (email) => {
    if (!email) return;
    const { failsKey, lockoutKey, cleanEmail } = getKeys(email);
    const client = getRedisClient();

    if (client && isRedisAvailable()) {
        try {
            await client.del(failsKey, lockoutKey);
        } catch (err) {
            logger.warn(`[Lockout] Redis cleanup failed: ${err.message}`);
        }
    }

    try {
        await User.updateOne(
            { email: cleanEmail },
            { $set: { failedLoginAttempts: 0, lockoutUntil: null } }
        );
    } catch (err) {
        logger.error(`[Lockout] Mongo reset failed: ${err.message}`);
    }
};

const unlockAccount = async (email) => {
    return recordSuccessfulLogin(email);
};

module.exports = {
    checkAccountLockout,
    recordFailedLogin,
    recordSuccessfulLogin,
    unlockAccount
};
