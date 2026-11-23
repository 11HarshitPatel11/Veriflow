const SENSITIVE_KEY_REGEX = /^(password|token|secret|authorization|cookie|accessToken|refreshToken|tokenHash)$/i;
const SENSITIVE_PARTIAL_REGEX = /password|secret|authorization/i;

const redact = (data) => {
    if (data === null || data === undefined) return data;
    if (typeof data !== 'object') return data;

    if (Array.isArray(data)) {
        return data.map(item => redact(item));
    }

    const cleaned = {};
    for (const [key, value] of Object.entries(data)) {
        if (SENSITIVE_KEY_REGEX.test(key) || SENSITIVE_PARTIAL_REGEX.test(key) || key.toLowerCase().includes('token')) {
            cleaned[key] = '[REDACTED]';
        } else if (typeof value === 'object' && value !== null) {
            cleaned[key] = redact(value);
        } else {
            cleaned[key] = value;
        }
    }
    return cleaned;
};

module.exports = { redact };
