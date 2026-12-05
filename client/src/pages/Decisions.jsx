import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookMarked, Search, X } from 'lucide-react';
import { format } from 'date-fns';
import api from '../services/api';
import { useProjectsQuery } from '../services/tasks.api';
import { groupDecisionsByMonth, getDecisionTargetPath } from '../utils/decisionsHelpers';
import {
    Avatar,
    Button,
    Card,
    EmptyState,
    ErrorState,
    PanelHeader,
    Pill,
    Select,
    Skeleton,
} from '../components/ui';

export const Decisions = () => {
    const [searchInput, setSearchInput] = useState('');
    const [debouncedQ, setDebouncedQ] = useState('');
    const [projectId, setProjectId] = useState('');
    const [authorId, setAuthorId] = useState('');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const itemRefs = useRef([]);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedQ(searchInput.trim()), 250);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const { data: projects = [] } = useProjectsQuery('active');
    const { data: orgUsers = [] } = useQuery({
        queryKey: ['org-users'],
        queryFn: async () => {
            const { data } = await api.get('/auth/users');
            return Array.isArray(data) ? data : data.users || data.data?.users || [];
        },
    });

    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['decisions', { q: debouncedQ, projectId, authorId, fromDate, toDate }],
        queryFn: async () => {
            const params = {};
            if (debouncedQ) params.q = debouncedQ;
            if (projectId) params.projectId = projectId;
            if (authorId) params.authorId = authorId;
            if (fromDate) params.from = new Date(`${fromDate}T00:00:00.000Z`).toISOString();
            if (toDate) params.to = new Date(`${toDate}T23:59:59.999Z`).toISOString();
            const res = await api.get('/decisions', { params });
            return res.data?.data || { decisions: [], nextCursor: null };
        },
    });

    const decisions = useMemo(() => data?.decisions || [], [data]);
    const grouped = useMemo(() => groupDecisionsByMonth(decisions), [decisions]);
    const hasFilters = Boolean(debouncedQ || projectId || authorId || fromDate || toDate);

    const clearFilters = () => {
        setSearchInput('');
        setDebouncedQ('');
        setProjectId('');
        setAuthorId('');
        setFromDate('');
        setToDate('');
    };

    const handleItemKeyDown = (e, flatIdx) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const next = itemRefs.current[flatIdx + 1];
            if (next) next.focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prev = itemRefs.current[flatIdx - 1];
            if (prev) prev.focus();
        }
    };

    let runningIndex = 0;

    return (
        <div className="max-w-5xl mx-auto space-y-6 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="text-[12px] font-bold tracking-[0.12em] uppercase text-muted">
                        Unified Governance
                    </div>
                    <h1 className="mt-1 text-[28px] sm:text-[34px] font-bold tracking-[-0.025em] text-ink leading-tight flex items-center gap-2.5">
                        <BookMarked className="w-7 h-7 text-brand" aria-hidden="true" />
                        Decision Log
                    </h1>
                    <p className="text-body text-muted mt-1">
                        Every pinned decision across tasks and approval workflows in one timeline.
                    </p>
                </div>
            </div>

            {/* Search & Filters */}
            <Card className="p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[220px]">
                        <Search
                            className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search pinned decisions…"
                            aria-label="Search decisions"
                            className="w-full h-[38px] pl-9 pr-3 rounded-control bg-card border border-line text-body text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand"
                        />
                    </div>

                    <div className="w-44">
                        <Select
                            aria-label="Filter by project"
                            value={projectId}
                            onChange={(e) => setProjectId(e.target.value)}
                            options={[
                                { value: '', label: 'All projects' },
                                ...projects.map((p) => ({ value: p._id, label: `${p.key} · ${p.name}` })),
                            ]}
                        />
                    </div>

                    <div className="w-44">
                        <Select
                            aria-label="Filter by author"
                            value={authorId}
                            onChange={(e) => setAuthorId(e.target.value)}
                            options={[
                                { value: '', label: 'All authors' },
                                ...orgUsers.map((u) => ({ value: u._id, label: u.name })),
                            ]}
                        />
                    </div>

                    <input
                        type="date"
                        aria-label="From date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        className="h-[38px] px-3 rounded-control bg-card border border-line text-body text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                    <input
                        type="date"
                        aria-label="To date"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        className="h-[38px] px-3 rounded-control bg-card border border-line text-body text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    />

                    {hasFilters && (
                        <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<X className="w-3.5 h-3.5" aria-hidden="true" />}
                            onClick={clearFilters}
                        >
                            Clear
                        </Button>
                    )}
                </div>
            </Card>

            {/* Timeline */}
            {isLoading ? (
                <Skeleton variant="card" height={260} />
            ) : isError ? (
                <ErrorState
                    title="Unable to load decisions"
                    message="Could not fetch pinned decisions right now."
                    onRetry={() => refetch()}
                />
            ) : grouped.length === 0 ? (
                <EmptyState
                    variant="results"
                    title="No decisions recorded yet"
                    description="Pin a comment as a decision on any task or workflow to build your audit timeline."
                />
            ) : (
                <div className="space-y-6">
                    {grouped.map((group) => (
                        <Card key={group.key}>
                            <PanelHeader
                                title={group.label}
                                meta={`${group.items.length} decision${group.items.length === 1 ? '' : 's'}`}
                            />
                            <div className="divide-y divide-line mt-2">
                                {group.items.map((item) => {
                                    const flatIdx = runningIndex++;
                                    const targetPath = getDecisionTargetPath(item);
                                    return (
                                        <Link
                                            key={item.id}
                                            ref={(el) => {
                                                itemRefs.current[flatIdx] = el;
                                            }}
                                            to={targetPath}
                                            onKeyDown={(e) => handleItemKeyDown(e, flatIdx)}
                                            className="flex items-start gap-3.5 py-3.5 px-2 -mx-2 rounded-row no-underline hover:bg-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                                        >
                                            <Avatar
                                                userId={item.authorId}
                                                name={item.authorName}
                                                size="md"
                                            />
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-[13px] font-bold text-ink">
                                                        {item.authorName}
                                                    </span>
                                                    <Pill variant={item.type === 'task' ? 'approval' : 'neutral'}>
                                                        {item.entityKey}
                                                    </Pill>
                                                    <span className="text-[13px] font-semibold text-ink truncate">
                                                        {item.entityTitle}
                                                    </span>
                                                    {item.projectName && (
                                                        <span className="text-[12px] text-muted">
                                                            · {item.projectName}
                                                        </span>
                                                    )}
                                                </div>
                                                <blockquote className="m-0 text-[14px] text-ink/90 border-l-2 border-brand pl-3 py-0.5">
                                                    “{item.message}”
                                                </blockquote>
                                            </div>
                                            <span className="text-[12px] text-muted whitespace-nowrap shrink-0">
                                                {item.pinnedAt
                                                    ? format(new Date(item.pinnedAt), 'MMM d, yyyy')
                                                    : ''}
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Decisions;
