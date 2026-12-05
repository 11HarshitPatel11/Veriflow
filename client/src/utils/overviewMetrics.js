/**
 * Computes real actionable items awaiting the signed-in user:
 * 1) Pending approval workflows whose next sequential PENDING step matches the user's role (or ADMIN)
 * 2) Open / In-Progress incidents assigned directly to the signed-in user
 */
export function computeOverviewMetrics(workflows = [], user = null, userRole = null, range = 'all') {
    const userId = user?._id?.toString();
    const list = Array.isArray(workflows) ? workflows : [];

    const pendingApprovals = [];
    const assignedIncidents = [];

    for (const wf of list) {
        if (wf.type === 'APPROVAL' && wf.status === 'SUBMITTED') {
            const steps = wf.approvalSteps || [];
            const nextPending = steps.find((s) => s.status === 'PENDING');
            if (nextPending) {
                const prevDone = steps
                    .filter((s) => s.level < nextPending.level)
                    .every((s) => s.status === 'APPROVED');
                const roleMatch = userRole === 'ADMIN' || userRole === nextPending.role;
                if (prevDone && roleMatch) {
                    pendingApprovals.push({ workflow: wf, nextStep: nextPending });
                }
            }
        } else if (
            wf.type === 'INCIDENT' &&
            (wf.status === 'OPEN' || wf.status === 'IN_PROGRESS')
        ) {
            const assignedId = (wf.assignedTo?._id || wf.assignedTo)?.toString();
            if (userId && assignedId === userId) {
                assignedIncidents.push({ workflow: wf, nextStep: null });
            }
        }
    }

    const needsYou = [...pendingApprovals, ...assignedIncidents].sort(
        (a, b) => new Date(b.workflow.createdAt) - new Date(a.workflow.createdAt)
    );

    const now = Date.now();
    const cutoff =
        range === 'today'
            ? now - 24 * 60 * 60 * 1000
            : range === 'week'
            ? now - 7 * 24 * 60 * 60 * 1000
            : 0;

    const scopedList = cutoff > 0
        ? list.filter((w) => new Date(w.createdAt).getTime() >= cutoff)
        : list;

    const openCount = scopedList.filter(
        (w) => w.status === 'SUBMITTED' || w.status === 'OPEN' || w.status === 'IN_PROGRESS'
    ).length;

    const rejectedOrIncidentOpen = scopedList.filter(
        (w) => w.status === 'REJECTED' || (w.type === 'INCIDENT' && w.status === 'OPEN')
    ).length;

    const completedCount = scopedList.filter(
        (w) => w.status === 'APPROVED' || w.status === 'RESOLVED'
    ).length;

    return {
        pendingApprovals,
        assignedIncidents,
        needsYou,
        stats: {
            openCount,
            rejectedOrIncidentOpen,
            completedCount,
            totalCount: list.length,
        },
    };
}

export function computeTaskHealthSummary(tasks = []) {
    const list = Array.isArray(tasks) ? tasks : [];
    let healthy = 0;
    let warning = 0;
    let critical = 0;

    for (const task of list) {
        if (task.status === 'done' || task.status === 'canceled') continue;
        const score = task.healthScore?.score ?? 100;
        if (score >= 85) healthy += 1;
        else if (score >= 70) warning += 1;
        else critical += 1;
    }

    return {
        healthy,
        warning,
        critical,
        total: healthy + warning + critical,
    };
}
