import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';

function truncateTitle(title = '', max = 24) {
    if (!title) return 'Approval gate';
    return title.length > max ? `${title.slice(0, max)}…` : title;
}

export function GateBadge({
    gate,
    workflowTitle = 'Approval workflow',
    canRemove = false,
    onRemove,
}) {
    if (!gate?.workflowId) return null;

    const isResolved = Boolean(gate.resolvedAt);
    const isRejected = gate.resolutionReason === 'REJECTED';

    let pillClasses = 'bg-pill-blue-bg text-pill-blue-text border-pill-blue-text/20';
    let statusLabel = 'Pending';
    if (isRejected) {
        pillClasses = 'bg-pill-coral-bg text-pill-coral-text border-pill-coral-text/25';
        statusLabel = 'Gate rejected (can proceed)';
    } else if (isResolved) {
        pillClasses = 'bg-pill-blue-bg text-brand border-brand/30';
        statusLabel = 'Gate cleared';
    }

    return (
        <div className="inline-flex items-center gap-1.5 flex-wrap">
            <Link
                to={`/workflows/${gate.workflowId}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[12px] font-bold border no-underline transition-opacity hover:opacity-90 ${pillClasses}`}
            >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{truncateTitle(workflowTitle, 24)}</span>
                <span className="opacity-75">· {statusLabel}</span>
            </Link>

            {canRemove && !isResolved && onRemove && (
                <button
                    type="button"
                    aria-label="Remove approval gate"
                    onClick={onRemove}
                    className="w-6 h-6 rounded-control grid place-items-center text-muted hover:text-pill-coral-text hover:bg-hover"
                >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

export default GateBadge;
