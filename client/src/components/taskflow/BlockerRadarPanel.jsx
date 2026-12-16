import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import { useBlockerGraphQuery } from '../../services/tasks.api';
import { Avatar, Button, EmptyState, PanelHeader, Skeleton } from '../ui';

function computeNodeCoords(nodes, tasksById) {
    const now = Date.now();
    const weekMs = 7 * 86_400_000;
    const coords = new Map();

    nodes.forEach((node, idx) => {
        const task = tasksById.get(node.id);
        const dueMs = task?.dueDate ? new Date(task.dueDate).getTime() : null;
        let radius = 152; // Later
        if (dueMs !== null) {
            if (dueMs <= now + 86_400_000) radius = 62; // Overdue / Today
            else if (dueMs <= now + weekMs) radius = 108; // This week
        } else if (node.isRootCause || node.isBlocked) {
            radius = 96;
        }
        const angle = (idx / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 3;
        coords.set(node.id, {
            x: Number((200 + radius * Math.cos(angle)).toFixed(1)),
            y: Number((200 + radius * Math.sin(angle)).toFixed(1)),
        });
    });

    return coords;
}

export function BlockerRadarPanel({
    projectId,
    projectKey,
    projectName,
    tasks = [],
    orgUsers = [],
    onSelectTask,
    compact = false,
    enabled = true,
}) {
    const navigate = useNavigate();
    const { data: graph, isLoading } = useBlockerGraphQuery(projectId, { enabled });
    const [hoveredId, setHoveredId] = useState(null);

    const tasksById = useMemo(
        () => new Map(tasks.map((t) => [t._id, t])),
        [tasks]
    );
    const usersById = useMemo(
        () => new Map(orgUsers.map((u) => [u._id, u])),
        [orgUsers]
    );

    const hasBlockers = Boolean(graph && graph.edges && graph.edges.length > 0);

    const coords = useMemo(
        () => (graph?.nodes ? computeNodeCoords(graph.nodes, tasksById) : new Map()),
        [graph, tasksById]
    );

    const primaryChain = graph?.chains?.[0] || null;
    const primaryRoot = primaryChain
        ? graph.rootCauses.find((r) => r.id === primaryChain.rootCauseId) || graph.rootCauses[0]
        : graph?.rootCauses?.[0] || null;
    const primaryTask = primaryRoot ? tasksById.get(primaryRoot.id) : null;
    const primaryAssignee = primaryTask?.assigneeId
        ? usersById.get(primaryTask.assigneeId)
        : null;

    const hoveredNode = hoveredId
        ? graph?.nodes?.find((n) => n.id === hoveredId)
        : null;
    const hoveredTask = hoveredNode ? tasksById.get(hoveredNode.id) : null;
    const hoveredAssignee = hoveredTask?.assigneeId
        ? usersById.get(hoveredTask.assigneeId)
        : null;

    if (isLoading) {
        return <Skeleton className="h-[360px] w-full rounded-card" />;
    }

    if (!hasBlockers) {
        return (
            <section
                aria-label="Blocker Radar"
                className="bg-radar-bg border border-line text-white rounded-card p-[24px]"
            >
                <PanelHeader
                    title="Blocker Radar"
                    titleClassName="!text-frame-muted"
                    metaClassName="!text-frame-muted"
                    meta={projectName || projectKey}
                />
                <EmptyState
                    variant="results"
                    title="All clear – no blocked tasks"
                    description="Every task in this project is flowing without open dependencies."
                />
            </section>
        );
    }

    const estDays = primaryChain
        ? Math.max(1, Math.round((primaryChain.totalEstimatedDelayHours || 8) / 8))
        : 1;
    const impactedTotal = primaryChain ? primaryChain.impactedCount + 1 : 1;

    return (
        <section
            aria-label="Blocker Radar"
            className="bg-radar-bg border border-line text-white rounded-card p-[24px] max-[860px]:p-[20px] flex flex-col min-w-0 relative"
        >
            <PanelHeader
                title="Blocker Radar"
                titleClassName="!text-frame-muted"
                metaClassName="!text-frame-muted"
                meta={
                    <>
                        <span className="w-[8px] h-[8px] rounded-full bg-brand-tint vf-live-ping inline-block" />
                        Live · {projectName || projectKey}
                    </>
                }
            />

            <div className="relative">
                <svg
                    viewBox="0 0 400 400"
                    role="img"
                    aria-label={`Blocker radar for ${projectName || projectKey}`}
                    className={`w-full h-auto ${compact ? 'max-h-[300px]' : 'max-h-[380px]'} block mx-auto`}
                >
                    <circle cx="200" cy="200" r="175" fill="none" stroke="#2B3858" />
                    <circle cx="200" cy="200" r="125" fill="none" stroke="#2B3858" />
                    <circle cx="200" cy="200" r="75" fill="none" stroke="#2B3858" />
                    <path d="M200 25V375M25 200H375" stroke="#1C2640" />

                    <g className="vf-sweep">
                        <path d="M200 200V25" stroke="#8FB0FF" strokeWidth="2" strokeOpacity=".8" />
                    </g>

                    <g fontFamily="Plus Jakarta Sans, Inter, sans-serif" fontSize="10" fontWeight="700" fill="#8793AD" letterSpacing="1.5">
                        <text x="206" y="130">TODAY</text>
                        <text x="206" y="80">THIS WEEK</text>
                        <text x="206" y="30">LATER</text>
                    </g>

                    {graph.edges.map((edge) => {
                        const a = coords.get(edge.from);
                        const b = coords.get(edge.to);
                        if (!a || !b) return null;
                        return (
                            <path
                                key={`${edge.from}-${edge.to}`}
                                className="vf-chain"
                                d={`M${a.x} ${a.y}L${b.x} ${b.y}`}
                                fill="none"
                                stroke="#FF7A6B"
                                strokeWidth="2"
                                strokeDasharray="6 4"
                            />
                        );
                    })}

                    <circle cx="200" cy="200" r="8" fill="#2A66FF" stroke="#fff" strokeWidth="2" />

                    {graph.nodes.map((node) => {
                        const pos = coords.get(node.id);
                        if (!pos) return null;
                        const isBlockedOrRoot = node.isBlocked || node.isRootCause;
                        const fill = isBlockedOrRoot ? '#FF7A6B' : '#BFD3FF';
                        const label = `${projectKey}-${node.number}`;
                        return (
                            <g
                                key={node.id}
                                className="cursor-pointer"
                                onMouseEnter={() => setHoveredId(node.id)}
                                onMouseLeave={() => setHoveredId(null)}
                                onClick={() => onSelectTask?.(node)}
                            >
                                {node.isRootCause && (
                                    <circle
                                        className="vf-pulse"
                                        cx={pos.x}
                                        cy={pos.y}
                                        r="9"
                                        fill="none"
                                        stroke="#FF7A6B"
                                        strokeWidth="2"
                                    />
                                )}
                                <circle
                                    cx={pos.x}
                                    cy={pos.y}
                                    r={node.isRootCause ? 8 : 6}
                                    fill={fill}
                                />
                                {isBlockedOrRoot && (
                                    <text
                                        x={pos.x}
                                        y={pos.y + 18}
                                        textAnchor="middle"
                                        fontSize="10"
                                        fontWeight="700"
                                        fill="#fff"
                                        stroke="var(--color-radar-bg)"
                                        strokeWidth="3"
                                        paintOrder="stroke"
                                    >
                                        {label}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </svg>

                {hoveredNode && (
                    <div
                        role="tooltip"
                        className="absolute top-3 right-3 bg-navy-2 border border-navy-line rounded-row p-3 text-[12px] max-w-[230px] shadow-lg pointer-events-none"
                    >
                        <div className="font-bold text-white">
                            {projectKey}-{hoveredNode.number} · {hoveredNode.title}
                        </div>
                        <div className="text-frame-muted mt-1">
                            Assignee: {hoveredAssignee?.name || 'Unassigned'}
                        </div>
                        {hoveredTask?.blockedForHours ? (
                            <div className="text-pill-coral-text mt-0.5">
                                Blocked {Math.max(1, Math.round(hoveredTask.blockedForHours / 24))}d
                            </div>
                        ) : null}
                    </div>
                )}
            </div>

            <div className="flex flex-wrap gap-y-[8px] gap-x-[20px] text-frame-muted text-[12px] mt-[8px] mb-[18px]">
                <span>
                    <i className="inline-block w-[8px] h-[8px] rounded-full mr-[8px] bg-coral" />
                    Blocked chain
                </span>
                <span>
                    <i className="inline-block w-[8px] h-[8px] rounded-full mr-[8px] bg-brand-tint" />
                    Flowing
                </span>
            </div>

            {primaryRoot && (
                <div className="mt-auto bg-navy-2 border border-navy-line rounded-row p-[16px] flex items-center gap-[16px] flex-wrap">
                    <Avatar
                        src={primaryAssignee?.avatar}
                        userId={primaryAssignee?._id || primaryRoot.id}
                        alt={primaryAssignee?.name || 'Owner'}
                        size="md"
                    />
                    <div>
                        <b className="block text-[15px] leading-[1.3] font-bold">
                            {impactedTotal} tasks, ~{estDays} days estimated delay
                        </b>
                        <span className="text-frame-muted text-[13px]">
                            Unblock {projectKey}-{primaryRoot.number} to free the chain
                        </span>
                    </div>
                    <Button
                        variant="primary"
                        size="sm"
                        className="ml-auto max-[860px]:ml-0 max-[860px]:w-full max-[860px]:h-[44px]"
                        leftIcon={<Send className="w-[15px] h-[15px]" strokeWidth={1.75} aria-hidden="true" />}
                        onClick={() => navigate('/communication')}
                    >
                        {primaryAssignee ? `Message ${primaryAssignee.name}` : 'Message assignee'}
                    </Button>
                </div>
            )}
        </section>
    );
}

export default BlockerRadarPanel;
