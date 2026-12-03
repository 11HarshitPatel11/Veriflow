import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, FolderKanban, ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import api from '../services/api';
import { useProjectsQuery } from '../services/tasks.api';
import useActiveOrg from '../hooks/useActiveOrg';
import {
    Avatar,
    Button,
    Card,
    EmptyState,
    ErrorState,
    Pill,
    Skeleton,
} from '../components/ui';
import { ProjectTile } from '../components/illustrations/ProjectTiles';
import { NewProjectModal } from '../components/taskflow/NewProjectModal';

export function Projects({ openNewOnMount = false }) {
    const navigate = useNavigate();
    const { hasRole } = useActiveOrg();
    const canManage = hasRole('ADMIN', 'MANAGER');
    const [isCreateOpen, setIsCreateOpen] = useState(openNewOnMount);

    const { data: projects, isLoading, isError, refetch } = useProjectsQuery('active');

    const { data: orgUsers = [] } = useQuery({
        queryKey: ['org-users'],
        queryFn: async () => {
            const { data } = await api.get('/auth/users');
            return data.users || data.data?.users || [];
        },
    });

    const userMap = new Map(orgUsers.map((u) => [u._id, u]));

    const handleCloseModal = () => {
        setIsCreateOpen(false);
        if (openNewOnMount) {
            navigate('/projects', { replace: true });
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <div className="text-meta uppercase tracking-[0.12em] text-muted font-bold">
                        TaskFlow
                    </div>
                    <h1 className="text-title max-[860px]:text-[32px] font-bold tracking-[-0.035em] text-ink m-0">
                        Projects
                    </h1>
                </div>

                {canManage && (
                    <Button
                        variant="primary"
                        leftIcon={<Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
                        onClick={() => setIsCreateOpen(true)}
                    >
                        New project
                    </Button>
                )}
            </div>

            {isLoading && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[0, 1, 2].map((i) => (
                        <Card key={i} className="space-y-4">
                            <Skeleton className="h-6 w-24" />
                            <Skeleton className="h-5 w-48" />
                            <Skeleton className="h-3 w-full" />
                        </Card>
                    ))}
                </div>
            )}

            {isError && !isLoading && (
                <ErrorState
                    title="Could not load projects"
                    description="Check your connection or active workspace and try again."
                    onRetry={refetch}
                />
            )}

            {!isLoading && !isError && (!projects || projects.length === 0) && (
                <EmptyState
                    variant="results"
                    title="No projects yet"
                    description={
                        canManage
                            ? 'Create your first TaskFlow project to organize tasks, blockers, and team workload.'
                            : 'No active projects in this workspace yet. Ask an Admin or Manager to create one.'
                    }
                    action={
                        canManage ? (
                            <Button
                                variant="primary"
                                leftIcon={<Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
                                onClick={() => setIsCreateOpen(true)}
                            >
                                New project
                            </Button>
                        ) : null
                    }
                />
            )}

            {!isLoading && !isError && projects && projects.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {projects.map((proj, idx) => {
                        const lead = proj.leadId ? userMap.get(proj.leadId) : null;
                        const lastActive = proj.updatedAt
                            ? formatDistanceToNow(new Date(proj.updatedAt), { addSuffix: true })
                            : 'recently';

                        return (
                            <Link
                                key={proj._id}
                                to={`/projects/${proj._id}`}
                                className="no-underline group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-card"
                            >
                                <Card className="h-full flex flex-col gap-4 transition-colors duration-hover ease-veriflow group-hover:border-brand/60">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <ProjectTile index={idx % 3} />
                                            <div className="min-w-0">
                                                <Pill variant="approval" className="mb-1">
                                                    {proj.key}
                                                </Pill>
                                                <h2 className="text-hero font-bold text-ink truncate m-0">
                                                    {proj.name}
                                                </h2>
                                            </div>
                                        </div>
                                        <ArrowRight
                                            className="w-4 h-4 text-muted shrink-0 transition-transform duration-hover group-hover:translate-x-0.5"
                                            strokeWidth={1.75}
                                            aria-hidden="true"
                                        />
                                    </div>

                                    {proj.description && (
                                        <p className="text-body text-muted line-clamp-2 m-0">
                                            {proj.description}
                                        </p>
                                    )}

                                    <div className="mt-auto pt-3 border-t border-line flex items-center justify-between gap-3 text-meta text-muted">
                                        <div className="flex items-center gap-2 min-w-0">
                                            {lead ? (
                                                <>
                                                    <Avatar
                                                        src={lead.avatar}
                                                        userId={lead._id}
                                                        alt={lead.name}
                                                        size="xs"
                                                    />
                                                    <span className="truncate">{lead.name}</span>
                                                </>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <FolderKanban className="w-3.5 h-3.5" aria-hidden="true" />
                                                    No lead
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3 shrink-0">
                                            <span>{proj.taskCounter || 0} tasks</span>
                                            <span>Active {lastActive}</span>
                                        </div>
                                    </div>
                                </Card>
                            </Link>
                        );
                    })}
                </div>
            )}

            <NewProjectModal
                isOpen={isCreateOpen}
                onClose={handleCloseModal}
                onCreated={(created) => navigate(`/projects/${created._id}`)}
            />
        </div>
    );
}

export default Projects;
