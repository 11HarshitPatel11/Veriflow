const WorkflowStates = {
    APPROVAL: {
        DRAFT: 'DRAFT',
        SUBMITTED: 'SUBMITTED',
        APPROVED: 'APPROVED',
        REJECTED: 'REJECTED'
    },
    INCIDENT: {
        OPEN: 'OPEN',
        IN_PROGRESS: 'IN_PROGRESS',
        RESOLVED: 'RESOLVED'
    }
};

const ValidTransitions = {
    APPROVAL: {
        DRAFT: ['SUBMITTED'],
        SUBMITTED: ['APPROVED', 'REJECTED'],
        APPROVED: [], // Final state
        REJECTED: []  // Final state
    },
    INCIDENT: {
        OPEN: ['IN_PROGRESS', 'RESOLVED'],
        IN_PROGRESS: ['RESOLVED'],
        RESOLVED: [] // Final state
    }
};

const validateTransition = (type, currentStatus, nextStatus) => {
    const transitions = ValidTransitions[type];
    if (!transitions) return false;

    // Prevent skipping or going back (regression)
    // For Approval, it might be more complex because of levels, but status-wise it's simple
    return transitions[currentStatus]?.includes(nextStatus);
};

module.exports = { WorkflowStates, validateTransition };
