const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Session = require('./session.model');

const COOKIE_NAME = 'veriflow_refresh_token';
const LEGACY_COOKIE_NAME = 'orbit_refresh_token';
const ACCESS_TOKEN_TTL = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_TOKEN_DAYS = 30;

// In-memory cache for session validity check in protect middleware (60-second TTL)
// Maps sid -> { isValid: boolean, cachedAt: number }
const sessionCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

const invalidateSessionCache = (sid) => {
    if (sid) {
        sessionCache.delete(sid.toString());
    }
};

const clearSessionCache = () => {
    sessionCache.clear();
};

const isSessionValid = async (sid) => {
    if (!sid) return false;
    const sidStr = sid.toString();
    const cached = sessionCache.get(sidStr);
    const now = Date.now();

    if (cached && (now - cached.cachedAt < CACHE_TTL_MS)) {
        return cached.isValid;
    }

    const session = await Session.findById(sid);
    const isValid = !!(session && !session.revokedAt && session.expiresAt > new Date());
    
    sessionCache.set(sidStr, { isValid, cachedAt: now });
    return isValid;
};

const hashToken = (rawToken) => {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
};

const generateAccessToken = (userId, sid) => {
    const ttl = process.env.JWT_EXPIRES_IN || process.env.JWT_ACCESS_EXPIRES_IN || '15m';
    return jwt.sign(
        { id: userId.toString(), sid: sid.toString() },
        process.env.JWT_SECRET,
        { expiresIn: ttl }
    );
};

const createSession = async (userId, req, familyId = null) => {
    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawRefreshToken);
    const sessionFamily = familyId || crypto.randomUUID();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

    const session = await Session.create({
        userId,
        tokenHash,
        familyId: sessionFamily,
        userAgent: req.headers['user-agent'] || '',
        ip: req.ip || req.connection?.remoteAddress || '',
        expiresAt
    });

    return { session, rawRefreshToken };
};

const rotateSession = async (oldSession, req) => {
    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const newTokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

    const newSession = await Session.create({
        userId: oldSession.userId,
        tokenHash: newTokenHash,
        familyId: oldSession.familyId,
        userAgent: req.headers['user-agent'] || oldSession.userAgent,
        ip: req.ip || req.connection?.remoteAddress || oldSession.ip,
        expiresAt
    });

    oldSession.revokedAt = new Date();
    oldSession.replacedBy = newSession._id;
    oldSession.lastUsedAt = new Date();
    await oldSession.save();

    invalidateSessionCache(oldSession._id);

    return { newSession, rawRefreshToken };
};

const setRefreshCookie = (res, rawRefreshToken) => {
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie(COOKIE_NAME, rawRefreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/api/auth',
        maxAge: REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000
    });
};

const clearRefreshCookie = (res) => {
    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie(COOKIE_NAME, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/api/auth'
    });
    // Backward compatibility: clear legacy cookie as well
    res.clearCookie(LEGACY_COOKIE_NAME, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/api/auth'
    });
};

const verifyCsrf = (req) => {
    const customHeader = req.headers['x-requested-with'];
    if (!customHeader) {
        return false;
    }

    const origin = req.headers.origin || req.headers.referer;
    if (origin) {
        const allowedOrigins = [
            process.env.FRONTEND_URL || 'http://localhost:5173',
            'http://localhost:5173',
            'http://127.0.0.1:5173'
        ];
        try {
            const parsedOrigin = new URL(origin).origin;
            const isMatch = allowedOrigins.some(ao => {
                try {
                    return new URL(ao).origin === parsedOrigin;
                } catch {
                    return false;
                }
            });
            if (!isMatch) {
                return false;
            }
        } catch {
            return false;
        }
    }

    return true;
};

module.exports = {
    COOKIE_NAME,
    LEGACY_COOKIE_NAME,
    hashToken,
    generateAccessToken,
    createSession,
    rotateSession,
    setRefreshCookie,
    clearRefreshCookie,
    verifyCsrf,
    isSessionValid,
    invalidateSessionCache,
    clearSessionCache
};
