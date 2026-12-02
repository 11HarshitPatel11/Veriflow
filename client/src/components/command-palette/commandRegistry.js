/**
 * Extensible Command Registry and Pure Matching/Shortcut Helpers for Veriflow.
 * Allows feature modules (e.g. TaskFlow) to register and unregister commands dynamically.
 */

const dynamicCommands = new Map();
const listeners = new Set();

function notify() {
    listeners.forEach((fn) => fn());
}

/**
 * Register a dynamic command (e.g., from TaskFlow or feature modules).
 * @param {object} command
 * @param {string} command.id
 * @param {string} command.label
 * @param {'Actions' | 'Jump to'} [command.group='Actions']
 * @param {string} [command.keywords]
 * @param {string} [command.shortcut]
 * @param {() => void} command.action
 * @returns {() => void} Unregister cleanup function
 */
export function registerCommand(command) {
    if (!command || !command.id || typeof command.action !== 'function') {
        throw new Error('registerCommand requires an id and an action function');
    }
    dynamicCommands.set(command.id, {
        group: 'Actions',
        ...command,
    });
    notify();
    return () => {
        dynamicCommands.delete(command.id);
        notify();
    };
}

/**
 * Register multiple commands at once and return a single cleanup disposer.
 * @param {Array<object>} commands
 * @returns {() => void}
 */
export function registerCommands(commands = []) {
    const disposers = commands.map((cmd) => registerCommand(cmd));
    return () => disposers.forEach((dispose) => dispose());
}

/**
 * Subscribe to dynamic registry updates (compatible with useSyncExternalStore).
 * @param {() => void} listener
 * @returns {() => void}
 */
export function subscribeRegistry(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/**
 * Return snapshot array of all dynamically registered commands.
 * @returns {Array<object>}
 */
export function getDynamicCommands() {
    return Array.from(dynamicCommands.values());
}

/**
 * Match and group commands against a search query.
 * Preserves group ordering ('Actions' first, then 'Jump to').
 *
 * @param {Array<object>} commands
 * @param {string} query
 * @returns {{ grouped: Array<{ group: string, items: Array<object> }>, flat: Array<object> }}
 */
export function matchCommands(commands = [], query = '') {
    const q = String(query || '').trim().toLowerCase();

    const filtered = !q
        ? commands
        : commands.filter((cmd) => {
              const haystack = [
                  cmd.label,
                  cmd.subtitle || '',
                  cmd.keywords || '',
                  cmd.group || '',
              ]
                  .join(' ')
                  .toLowerCase();

              // Support space-separated multi-term matching + contiguous substring
              const tokens = q.split(/\s+/).filter(Boolean);
              return tokens.every((t) => haystack.includes(t));
          });

    const groupOrder = ['Actions', 'Jump to'];
    const map = new Map();
    for (const g of groupOrder) map.set(g, []);

    for (const item of filtered) {
        const g = item.group || 'Actions';
        if (!map.has(g)) map.set(g, []);
        map.get(g).push(item);
    }

    const grouped = [];
    const flat = [];
    for (const [group, items] of map.entries()) {
        if (items.length > 0) {
            grouped.push({ group, items });
            flat.push(...items);
        }
    }

    return { grouped, flat };
}

/**
 * Compute next active index cleanly with wrap-around.
 * @param {string} key
 * @param {number} currentIndex
 * @param {number} total
 * @returns {number}
 */
export function computePaletteNextIndex(key, currentIndex, total) {
    if (total <= 0) return -1;
    if (key === 'ArrowDown') return (currentIndex + 1) % total;
    if (key === 'ArrowUp') return (currentIndex - 1 + total) % total;
    if (key === 'Home') return 0;
    if (key === 'End') return total - 1;
    return currentIndex;
}

/**
 * Global navigation chord targets triggered by "g then d/a/c/k".
 */
export const NAVIGATION_CHORDS = {
    d: { path: '/', label: 'Overview', shortcut: 'G D' },
    a: { path: '/workflows', label: 'Workflows & Approvals', shortcut: 'G A' },
    c: { path: '/communication', label: 'Communication', shortcut: 'G C' },
    k: { path: '/calendar', label: 'Calendar', shortcut: 'G K' },
};

/**
 * Check if keyboard event target is an editable text input/control.
 * Used to disable global "g then d/a/c/k" shortcuts while typing.
 *
 * @param {EventTarget | null} target
 * @returns {boolean}
 */
export function isTypingTarget(target) {
    if (!target || typeof target !== 'object') return false;
    const tag = String(target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return false;
}
