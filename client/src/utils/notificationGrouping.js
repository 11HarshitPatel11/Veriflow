export function groupNotifications(notifications = []) {
    const list = Array.isArray(notifications) ? notifications : [];
    const urgent = [];
    const normal = [];
    const low = [];
    let badgeCount = 0;

    for (const n of list) {
        const prio = n.priority || 'normal';
        if (prio === 'urgent') {
            urgent.push(n);
            if (!n.isRead) badgeCount += 1;
        } else if (prio === 'low') {
            low.push(n);
        } else {
            normal.push(n);
            if (!n.isRead) badgeCount += 1;
        }
    }

    return { urgent, normal, low, badgeCount };
}
