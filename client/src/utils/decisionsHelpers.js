import { format } from 'date-fns';

export function groupDecisionsByMonth(decisions = []) {
    const groups = [];
    const byKey = new Map();
    for (const d of decisions) {
        const dt = d.pinnedAt ? new Date(d.pinnedAt) : new Date();
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const label = format(dt, 'MMMM yyyy');
        if (!byKey.has(key)) {
            const grp = { key, label, items: [] };
            byKey.set(key, grp);
            groups.push(grp);
        }
        byKey.get(key).items.push(d);
    }
    return groups;
}

export function getDecisionTargetPath(decision) {
    if (decision.type === 'task' && decision.projectId) {
        return `/projects/${decision.projectId}?task=${encodeURIComponent(decision.entityKey || decision.entityId)}`;
    }
    return `/workflows/${decision.entityId}`;
}
