import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { Clock, Search } from 'lucide-react';
import useActiveOrg from '../hooks/useActiveOrg';
import {
    Avatar,
    Card,
    EmptyState,
    ErrorState,
    Input,
    Pill,
    Select,
    Skeleton,
} from '../components/ui';

const DATE_RANGE_OPTIONS = [
    { value: 'all', label: 'All time' },
    { value: '24h', label: 'Last 24 hours' },
    { value: '7d', label: 'Last 7 days' },
    { value: '30d', label: 'Last 30 days' },
];

const AuditLogs = () => {
    const { orgId, hasRole } = useActiveOrg();
    const canViewLogs = hasRole('ADMIN', 'HR');

    const [searchQuery, setSearchQuery] = useState('');
    const [actionFilter, setActionFilter] = useState('ALL');
    const [entityFilter, setEntityFilter] = useState('ALL');
    const [dateWindow, setDateWindow] = useState('all');
    const [nowMs, setNowMs] = useState(() => Date.now());

    const {
        data: logs = [],
        isLoading,
        isError,
        refetch,
    } = useQuery({
        queryKey: ['audit-logs', orgId],
        queryFn: async () => {
            const { data } = await api.get('/audit');
            return data;
        },
        enabled: canViewLogs,
    });

    const actionOptions = useMemo(() => {
        const actions = Array.from(new Set(logs.map((l) => l.action).filter(Boolean)));
        return [
            { value: 'ALL', label: 'All actions' },
            ...actions.map((a) => ({ value: a, label: a.replace(/_/g, ' ') })),
        ];
    }, [logs]);

    const entityOptions = useMemo(() => {
        const entities = Array.from(new Set(logs.map((l) => l.entityType).filter(Boolean)));
        return [
            { value: 'ALL', label: 'All entities' },
            ...entities.map((e) => ({ value: e, label: e })),
        ];
    }, [logs]);

    const filteredLogs = useMemo(() => {
        const cutoffMs =
            dateWindow === '24h'
                ? 24 * 60 * 60 * 1000
                : dateWindow === '7d'
                ? 7 * 24 * 60 * 60 * 1000
                : dateWindow === '30d'
                ? 30 * 24 * 60 * 60 * 1000
                : 0;
        const q = searchQuery.trim().toLowerCase();

        return logs.filter((log) => {
            if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
            if (entityFilter !== 'ALL' && log.entityType !== entityFilter) return false;
            if (cutoffMs > 0 && nowMs - new Date(log.createdAt).getTime() > cutoffMs) {
                return false;
            }
            if (q) {
                const actorName = (log.actorId?.name || 'System').toLowerCase();
                const actionText = (log.action || '').toLowerCase();
                const entityText = `${log.entityType || ''} ${log.entityId || ''}`.toLowerCase();
                if (!actorName.includes(q) && !actionText.includes(q) && !entityText.includes(q)) {
                    return false;
                }
            }
            return true;
        });
    }, [logs, actionFilter, entityFilter, dateWindow, searchQuery, nowMs]);

    if (!canViewLogs) {
        return (
            <div className="max-w-3xl mx-auto py-12 animate-fade-in">
                <EmptyState
                    variant="403"
                    title="Access denied"
                    description="Only ADMIN and HR roles can view organization audit logs."
                />
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="space-y-4">
                <Skeleton variant="text" width="220px" />
                <Skeleton variant="row" />
                <Skeleton variant="row" />
                <Skeleton variant="row" />
                <Skeleton variant="row" />
            </div>
        );
    }

    if (isError) {
        return (
            <ErrorState
                title="Could not load audit logs"
                message="Unable to retrieve immutable audit records for this organization."
                onRetry={refetch}
            />
        );
    }

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div>
                <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight">
                    Audit logs
                </h1>
                <p className="text-body text-muted mt-1">
                    Immutable chronological record of workspace actions and role changes.
                </p>
            </div>

            {/* Filters Bar */}
            <Card className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Input
                    aria-label="Search audit logs"
                    placeholder="Filter by actor, action, ID..."
                    leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
                <Select
                    aria-label="Filter by action"
                    value={actionFilter}
                    options={actionOptions}
                    onChange={(e) => setActionFilter(e.target.value)}
                />
                <Select
                    aria-label="Filter by entity"
                    value={entityFilter}
                    options={entityOptions}
                    onChange={(e) => setEntityFilter(e.target.value)}
                />
                <Select
                    aria-label="Filter by date range"
                    value={dateWindow}
                    options={DATE_RANGE_OPTIONS}
                    onChange={(e) => {
                        setNowMs(Date.now());
                        setDateWindow(e.target.value);
                    }}
                />
            </Card>

            {filteredLogs.length === 0 ? (
                <EmptyState
                    variant="results"
                    title="No audit events match"
                    description="Try clearing your search query or expanding the date window."
                    actionLabel={
                        searchQuery || actionFilter !== 'ALL' || entityFilter !== 'ALL' || dateWindow !== 'all'
                            ? 'Reset filters'
                            : undefined
                    }
                    onAction={() => {
                        setSearchQuery('');
                        setActionFilter('ALL');
                        setEntityFilter('ALL');
                        setDateWindow('all');
                    }}
                />
            ) : (
                <div className="rounded-card border border-line bg-card overflow-hidden">
                    <div className="max-h-[640px] overflow-auto">
                        <table className="w-full text-left border-collapse min-w-[720px]">
                            <thead className="sticky top-0 z-10 bg-card border-b border-line text-[11px] uppercase tracking-wider text-muted font-semibold">
                                <tr>
                                    <th scope="col" className="px-4 py-3">Action</th>
                                    <th scope="col" className="px-4 py-3">Actor</th>
                                    <th scope="col" className="px-4 py-3">Entity</th>
                                    <th scope="col" className="px-4 py-3">Details</th>
                                    <th scope="col" className="px-4 py-3 text-right">Timestamp</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line text-sm">
                                {filteredLogs.map((log) => (
                                    <tr key={log._id} className="hover:bg-hover/60 transition-colors align-top">
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <Pill
                                                variant={
                                                    log.action?.includes('REJECT') ||
                                                    log.action?.includes('DELETE') ||
                                                    log.action?.includes('REVOKE')
                                                        ? 'blocked'
                                                        : 'approval'
                                                }
                                            >
                                                {log.action.replace(/_/g, ' ')}
                                            </Pill>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <Avatar
                                                    userId={log.actorId?._id}
                                                    name={log.actorId?.name || 'System'}
                                                    size="xs"
                                                />
                                                <span className="font-medium text-ink">
                                                    {log.actorId?.name || 'System'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-muted font-mono text-xs">
                                            {log.entityType} · {log.entityId?.slice(0, 8)}
                                        </td>
                                        <td className="px-4 py-3 max-w-xs">
                                            {log.details && Object.keys(log.details).length > 0 ? (
                                                <code className="block truncate text-xs text-muted bg-hover px-2 py-1 rounded">
                                                    {JSON.stringify(log.details)}
                                                </code>
                                            ) : (
                                                <span className="text-xs text-muted">—</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-right text-xs text-muted">
                                            <span className="inline-flex items-center gap-1">
                                                <Clock className="w-3 h-3" aria-hidden="true" />
                                                {new Date(log.createdAt).toLocaleString()}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AuditLogs;
