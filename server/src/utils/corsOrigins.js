/**
 * Build the CORS & CSRF origin allowlist from FRONTEND_URL (comma-separated).
 * Wildcards ('*') are stripped so production never permits arbitrary origins.
 * In non-production environments, local Vite dev origins are included automatically.
 */
const getAllowedOrigins = () => {
    const raw = process.env.FRONTEND_URL || '';
    const configured = raw
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter((origin) => origin.length > 0 && origin !== '*');

    if (process.env.NODE_ENV !== 'production') {
        for (const devOrigin of ['http://localhost:5173', 'http://127.0.0.1:5173']) {
            if (!configured.includes(devOrigin)) {
                configured.push(devOrigin);
            }
        }
    }

    return configured;
};

const isOriginAllowed = (origin) => {
    if (!origin) return true;
    const normalized = origin.trim().replace(/\/+$/, '');
    return getAllowedOrigins().includes(normalized);
};

const corsOriginDelegate = (origin, callback) => {
    if (isOriginAllowed(origin)) {
        callback(null, true);
    } else {
        callback(new Error('Not allowed by CORS'));
    }
};

module.exports = {
    getAllowedOrigins,
    isOriginAllowed,
    corsOriginDelegate
};
