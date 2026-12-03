import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Archive, ArrowLeft } from 'lucide-react';
import api from '../services/api';
import {
    useArchiveProjectMutation,
    useProjectQuery,
    useTasksQuery,
    useUpdateProjectMutation,
    useWorkloadQuery,
} from '../services/tasks.api';
import useActiveOrg from '../hooks/useActiveOrg';
import { useProjectSocket } from '../hooks/useProjectSocket';
import {
    Avatar,
    Button,
    Card,
    EmptyState,
    ErrorState,
    Input,
    Modal,
    PanelHeader,
    Pill,
    SegmentedControl,
    Select,
    Skeleton,
} from '../components/ui';
import { KanbanBoard } from '../components/taskflow/KanbanBoard';
import { TaskListView } from '../components/taskflow/TaskListView';
import { TaskDetailDrawer } from '../components/taskflow/TaskDetailDrawer';
import { BlockerRadarPanel } from '../components/taskflow/BlockerRadarPanel';

const TAB_OPTIONS = [
    { value: 'board', label: 'Board' },
    { value: 'list', label: 'List' },
    { value: 'blockers', label: 'Blockers' },
    { value: 'members', label: 'Members' },
    { value: 'settings', label: 'Settings' },
];

function ProjectSettingsCard({ project, orgUsers, canManage, onOpenArchive }) {
    const updateProject = useUpdateProjectMutation(project._id);
    const [form, setForm] = useState({
        name: project.name || '',
        description: project.description || '',
        leadId: project.leadId || '',
    });

    const handleSaveSettings = async (e) => {
        e.preventDefault();
        try {
            await updateProject.mutateAsync({
                name: form.name.trim(),
                description: form.description,
                leadId: form.leadId || null,
            });
            toast.success('Project settings updated');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to update project');
        }
    };

    return (
        <Card className="max-w-xl space-y-6">
            <PanelHeader title="Project Settings" meta={project.key} />
            <form onSubmit={handleSaveSettings} className="space-y-4">
                <Input
                    label="Project name"
                    value={form.name}
                    onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                    disabled={!canManage}
                    required
                />
                <Input
                    label="Description"
                    value={form.description}
                    onChange={(e) =>
                        setForm((s) => ({ ...s, description: e.target.value }))
                    }
                    disabled={!canManage}
                />
                <Select
                    label="Project lead"
                    value={form.leadId}
                    onChange={(e) => setForm((s) => ({ ...s, leadId: e.target.value }))}
                    disabled={!canManage}
                    options={[
                        { value: '', label: 'Unassigned' },
                        ...orgUsers.map((u) => ({
                            value: u._id,
                            label: u.name || u.email,
                        })),
                    ]}
                />
                {canManage && (
                    <div className="flex items-center justify-between pt-2">
                        <Button
                            type="button"
                            variant="danger"
                            leftIcon={<Archive className="w-4 h-4" aria-hidden="true" />}
                            onClick={onOpenArchive}
                        >
                            Archive project
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            loading={updateProject.isPending}
                        >
                            Save changes
                        </Button>
                    </div>
                )}
            </form>
        </Card>
    );
}

export function ProjectDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { hasRole } = useActiveOrg();
    const canManage = hasRole('ADMIN', 'MANAGER');

    const activeTab = searchParams.get('tab') || 'board';
    const taskParam = searchParams.get('task') || '';
    const { connected: isSocketLive } = useProjectSocket(id);

    const { data: project, isLoading, isError, refetch } = useProjectQuery(id);
    const { data: projectTasksData } = useTasksQuery(id, {});
    const archiveProject = useArchiveProjectMutation(id || '');
    const { data: workload } = useWorkloadQuery();

    const selectedTask = (projectTasksData?.tasks || []).find((t) => {
        if (!taskParam || !project) return false;
        return `${project.key}-${t.number}` === taskParam || t._id === taskParam;
    });

    const { data: orgUsers = [] } = useQuery({
        queryKey: ['org-users'],
        queryFn: async () => {
            const { data } = await api.get('/auth/users');
            return data.users || data.data?.users || [];
        },
    });

    const [isArchiveOpen, setIsArchiveOpen] = useState(false);

    const handleTabChange = (nextTab) => {
        const next = new URLSearchParams(searchParams);
        next.set('tab', nextTab);
        setSearchParams(next);
    };

    const handleConfirmArchive = async () => {
        try {
            await archiveProject.mutateAsync();
            toast.success('Project archived');
            setIsArchiveOpen(false);
            navigate('/projects');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to archive project');
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-10 w-64" />
                <Skeleton className="h-80 w-full" />
            </div>
        );
    }

    if (isError || !project) {
        return (
            <ErrorState
                title="Project not found"
                description="This project may have been archived or belongs to another workspace."
                onRetry={refetch}
            />
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                    <Link
                        to="/projects"
                        className="inline-flex items-center gap-1.5 text-meta font-semibold text-muted hover:text-ink no-underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        All projects
                    </Link>
                    <div className="flex items-center gap-3">
                        <Pill variant="approval">{project.key}</Pill>
                        <h1 className="text-[28px] max-[860px]:text-[22px] font-bold tracking-[-0.03em] text-ink m-0">
                            {project.name}
                        </h1>
                        <span
                            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted ml-1"
                            title={isSocketLive ? 'Live updates connected' : 'Reconnecting'}
                        >
                            <span
                                className={`w-2 h-2 rounded-full inline-block ${
                                    isSocketLive ? 'bg-brand-tint vf-live-ping' : 'bg-muted'
                                }`}
                                aria-hidden="true"
                            />
                            {isSocketLive ? 'Live' : 'Reconnecting'}
                        </span>
                    </div>
                </div>

                <SegmentedControl
                    options={TAB_OPTIONS}
                    value={activeTab}
                    onChange={handleTabChange}
                    aria-label="Project view"
                />
            </div>

            {activeTab === 'board' && (
                <KanbanBoard
                    projectId={project._id}
                    projectKey={project.key}
                    orgUsers={orgUsers}
                    onOpenTask={(task) => {
                        const next = new URLSearchParams(searchParams);
                        next.set('task', `${project.key}-${task.number}`);
                        setSearchParams(next);
                    }}
                />
            )}

            {activeTab === 'list' && (
                <TaskListView
                    projectId={project._id}
                    projectKey={project.key}
                    orgUsers={orgUsers}
                    onOpenTask={(task) => {
                        const next = new URLSearchParams(searchParams);
                        next.set('task', `${project.key}-${task.number}`);
                        setSearchParams(next);
                    }}
                />
            )}

            {activeTab === 'blockers' && (
                <BlockerRadarPanel
                    projectId={project._id}
                    projectKey={project.key}
                    projectName={project.name}
                    tasks={projectTasksData?.tasks || []}
                    orgUsers={orgUsers}
                    onSelectTask={(node) => {
                        const next = new URLSearchParams(searchParams);
                        next.set('task', `${project.key}-${node.number}`);
                        setSearchParams(next);
                    }}
                />
            )}

            {activeTab === 'members' && (
                <Card>
                    <PanelHeader
                        title="Workspace Members & Weekly Load"
                        meta={`${workload?.members?.length ?? orgUsers.length} members`}
                    />
                    <div className="divide-y divide-line">
                        {(workload?.members || []).map((m) => (
                            <div
                                key={m.userId}
                                className="py-3 flex items-center justify-between gap-4"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <Avatar userId={m.userId} alt={m.name} size="sm" />
                                    <div className="min-w-0">
                                        <div className="font-semibold text-ink truncate">{m.name}</div>
                                        <div className="text-meta text-muted truncate">
                                            {m.role} · {m.allocatedHours}h / {m.capacityHours}h
                                        </div>
                                    </div>
                                </div>
                                <Pill variant={m.overCapacity ? 'blocked' : 'approval'}>
                                    {m.loadPercent}%
                                </Pill>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {activeTab === 'settings' && (
                <ProjectSettingsCard
                    key={`${project._id}-${project.updatedAt}`}
                    project={project}
                    orgUsers={orgUsers}
                    canManage={canManage}
                    onOpenArchive={() => setIsArchiveOpen(true)}
                />
            )}

            <Modal
                isOpen={isArchiveOpen}
                onClose={() => setIsArchiveOpen(false)}
                title={`Archive ${project.name}?`}
                description="Archived projects are hidden from active boards and cannot accept new tasks."
                footer={
                    <>
                        <Button variant="secondary" onClick={() => setIsArchiveOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            loading={archiveProject.isPending}
                            onClick={handleConfirmArchive}
                        >
                            Archive project
                        </Button>
                    </>
                }
            />

            <TaskDetailDrawer
                taskId={selectedTask?._id || ''}
                projectId={project._id}
                projectKey={project.key}
                orgUsers={orgUsers}
                onClose={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete('task');
                    setSearchParams(next);
                }}
                onSelectTask={(t) => {
                    const next = new URLSearchParams(searchParams);
                    next.set('task', `${project.key}-${t.number}`);
                    setSearchParams(next);
                }}
            />
        </div>
    );
}

export default ProjectDetail;
