/**
 * Generates a 2-5 uppercase letter project key from a project name.
 */
export function generateProjectKey(name = '') {
    const words = String(name)
        .trim()
        .replace(/[^a-zA-Z\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);

    if (words.length === 0) return '';
    if (words.length === 1) {
        return words[0].slice(0, 4).toUpperCase();
    }
    return words
        .map((w) => w[0])
        .join('')
        .slice(0, 5)
        .toUpperCase();
}
