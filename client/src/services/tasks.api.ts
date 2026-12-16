import {
    QueryClient,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from './api';

export type TaskStatus =
    | 'backlog'
    | 'todo'
    | 'in_progress'
    | 'in_review'
    | 'done'
    | 'canceled';

export type TaskPriority = 'none' | 'low' | 'medium' | 'high' | 'urgent';

export interface ProjectDTO {
    _id: string;
    orgId: string;
    key: string;
    name: string;
    description?: string;
    status: 'active' | 'archived';
    leadId?: string | null;
    taskCounter: number;
    createdBy: string;
    archivedAt?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface TaskGateDTO {
    workflowId: string;
    requiredStatus: 'APPROVED';
    openedAt: string;
    resolvedAt?: string | null;
    resolvedBy?: string | null;
    resolutionReason?: 'APPROVED' | 'REJECTED' | null;
}

export interface TaskHealthScoreDTO {
    score: number;
    reasons: string[];
    computedAt?: string | null;
}

export interface TaskDTO {
    _id: string;
    orgId: string;
    projectId: string;
    number: number;
    title: string;
    description?: string;
    status: TaskStatus;
    priority: TaskPriority;
    assigneeId?: string | null;
    reporterId: string;
    labels: string[];
    estimateHours: number;
    dueDate?: string | null;
    blockedBy: string[];
    order: string;
    version: number;
    isDecision?: boolean;
    isBlocked?: boolean;
    blockedForHours?: number;
    isGated?: boolean;
    gate?: TaskGateDTO;
    healthScore?: TaskHealthScoreDTO;
    startedAt?: string | null;
    completedAt?: string | null;
    archivedAt?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface TaskFilters {
    status?: TaskStatus;
    assigneeId?: string;
    priority?: TaskPriority;
    label?: string;
    isBlocked?: 'true' | 'false';
    dueBefore?: string;
    q?: string;
    sort?: 'order' | 'dueDate';
    cursor?: string;
    limit?: number;
    isDecision?: 'true' | 'false';
    updatedAfter?: string;
    isGated?: 'true' | 'false';
    healthBelow?: number;
}

export interface TasksListResponse {
    tasks: TaskDTO[];
    nextCursor: string | null;
}

export interface BlockerGraphNode {
    id: string;
    number: number;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    estimateHours: number;
    isBlocked: boolean;
    isRootCause: boolean;
}

export interface BlockerGraphEdge {
    from: string;
    to: string;
}

export interface BlockerGraphChain {
    rootCauseId: string;
    impactedCount: number;
    totalEstimatedDelayHours: number;
    impactedTaskIds: string[];
}

export interface BlockerGraphDTO {
    nodes: BlockerGraphNode[];
    edges: BlockerGraphEdge[];
    rootCauses: BlockerGraphNode[];
    chains: BlockerGraphChain[];
}

export interface WorkloadMemberDTO {
    userId: string;
    name: string;
    email: string;
    role: string;
    capacityHours: number;
    allocatedHours: number;
    loadPercent: number;
    taskCount: number;
    overCapacity: boolean;
}

export interface WorkloadResponse {
    weekStart: string;
    weekEnd: string;
    members: WorkloadMemberDTO[];
}

export const taskKeys = {
    projects: () => ['projects'] as const,
    project: (id: string) => ['project', id] as const,
    tasks: (projectId: string, filters: TaskFilters = {}) =>
        ['tasks', projectId, filters] as const,
    task: (id: string) => ['task', id] as const,
    blockerGraph: (projectId: string) => ['blocker-graph', projectId] as const,
    workload: () => ['workload'] as const,
    taskComments: (id: string) => ['task-comments', id] as const,
};

// --- Raw API Wrappers ---

export async function listProjects(status?: 'active' | 'archived'): Promise<ProjectDTO[]> {
    const { data } = await api.get('/projects', { params: status ? { status } : undefined });
    return data.data.projects;
}

export async function getProject(id: string): Promise<ProjectDTO> {
    const { data } = await api.get(`/projects/${id}`);
    return data.data.project;
}

export async function createProject(payload: {
    key: string;
    name: string;
    description?: string;
    leadId?: string;
}): Promise<ProjectDTO> {
    const { data } = await api.post('/projects', payload);
    return data.data.project;
}

export async function updateProject(
    id: string,
    payload: { name?: string; description?: string; leadId?: string | null }
): Promise<ProjectDTO> {
    const { data } = await api.patch(`/projects/${id}`, payload);
    return data.data.project;
}

export async function archiveProject(id: string): Promise<ProjectDTO> {
    const { data } = await api.post(`/projects/${id}/archive`);
    return data.data.project;
}

export async function listTasks(
    projectId: string,
    filters: TaskFilters = {}
): Promise<TasksListResponse> {
    const params: Record<string, string | number> = {};
    Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
            params[k] = v;
        }
    });
    const { data } = await api.get(`/projects/${projectId}/tasks`, { params });
    return data.data;
}

export async function listOrgTasks(filters: TaskFilters = {}): Promise<TasksListResponse> {
    const params: Record<string, string | number> = {};
    Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
            params[k] = v;
        }
    });
    const { data } = await api.get('/tasks', { params });
    return data.data;
}

export async function getTask(id: string): Promise<TaskDTO> {
    const { data } = await api.get(`/tasks/${id}`);
    return data.data.task;
}

export async function createTask(
    projectId: string,
    payload: {
        title: string;
        description?: string;
        status?: TaskStatus;
        priority?: TaskPriority;
        assigneeId?: string | null;
        labels?: string[];
        estimateHours?: number;
        dueDate?: string | null;
    }
): Promise<TaskDTO> {
    const { data } = await api.post(`/projects/${projectId}/tasks`, payload);
    return data.data.task;
}

export async function updateTask(
    id: string,
    payload: {
        title?: string;
        description?: string;
        priority?: TaskPriority;
        assigneeId?: string | null;
        labels?: string[];
        estimateHours?: number;
        dueDate?: string | null;
        isDecision?: boolean;
    }
): Promise<TaskDTO> {
    const { data } = await api.patch(`/tasks/${id}`, payload);
    return data.data.task;
}

export async function moveTask(
    id: string,
    payload: {
        toStatus: TaskStatus;
        beforeId?: string | null;
        afterId?: string | null;
        expectedVersion: number;
    }
): Promise<{ task: TaskDTO; warnings?: string[] }> {
    const { data } = await api.patch(`/tasks/${id}/move`, payload);
    return data.data;
}

export async function deleteTask(id: string): Promise<TaskDTO> {
    const { data } = await api.delete(`/tasks/${id}`);
    return data.data.task;
}

export async function addBlocker(id: string, blockerId: string): Promise<TaskDTO> {
    const { data } = await api.post(`/tasks/${id}/blockers`, { blockerId });
    return data.data.task;
}

export async function removeBlocker(id: string, blockerId: string): Promise<TaskDTO> {
    const { data } = await api.delete(`/tasks/${id}/blockers/${blockerId}`);
    return data.data.task;
}

export async function addTaskGate(id: string, workflowId: string): Promise<TaskDTO> {
    const { data } = await api.post(`/tasks/${id}/gate`, { workflowId });
    return data.data.task;
}

export async function removeTaskGate(id: string): Promise<TaskDTO> {
    const { data } = await api.delete(`/tasks/${id}/gate`);
    return data.data.task;
}

export async function getBlockerGraph(projectId: string): Promise<BlockerGraphDTO> {
    const { data } = await api.get(`/projects/${projectId}/blocker-graph`);
    return data.data;
}

export async function getWorkload(weekStart?: string): Promise<WorkloadResponse> {
    const { data } = await api.get('/workload', {
        params: weekStart ? { weekStart } : undefined,
    });
    return data.data;
}

export async function updateMemberCapacity(
    userId: string,
    capacityHours: number
): Promise<{ userId: string; capacityHours: number }> {
    const { data } = await api.patch(`/organizations/members/${userId}/capacity`, {
        capacityHours,
    });
    return data.data;
}

// --- Pure Cache Helpers (Optimistic & Real-Time Merge) ---

export function applyOptimisticTaskMove(
    queryClient: QueryClient,
    projectId: string,
    params: { taskId: string; toStatus: TaskStatus; order?: string }
): Array<[readonly unknown[], TasksListResponse | undefined]> {
    const matching = queryClient.getQueriesData<TasksListResponse>({
        queryKey: ['tasks', projectId],
    });

    for (const [qKey, prev] of matching) {
        if (!prev?.tasks) continue;
        queryClient.setQueryData<TasksListResponse>(qKey, {
            ...prev,
            tasks: prev.tasks.map((t) =>
                t._id === params.taskId
                    ? {
                          ...t,
                          status: params.toStatus,
                          ...(params.order ? { order: params.order } : {}),
                      }
                    : t
            ),
        });
    }

    return matching;
}

export interface SocketTaskPayload {
    taskId: string;
    projectId: string;
    version: number;
    status?: TaskStatus;
    order?: string;
    number?: number;
    title?: string;
    priority?: TaskPriority;
    changedFields?: string[];
}

export function mergeSocketTaskEvent(
    queryClient: QueryClient,
    projectId: string,
    event: 'task_created' | 'task_updated' | 'task_moved' | 'task_deleted',
    payload: SocketTaskPayload
): void {
    if (!payload || payload.projectId !== projectId) return;

    const matching = queryClient.getQueriesData<TasksListResponse>({
        queryKey: ['tasks', projectId],
    });

    for (const [qKey, prev] of matching) {
        if (!prev?.tasks) continue;
        const idx = prev.tasks.findIndex((t) => t._id === payload.taskId);

        if (event === 'task_deleted') {
            if (idx >= 0) {
                queryClient.setQueryData<TasksListResponse>(qKey, {
                    ...prev,
                    tasks: prev.tasks.filter((t) => t._id !== payload.taskId),
                });
            }
            continue;
        }

        if (event === 'task_created') {
            if (idx === -1) {
                const newTask: TaskDTO = {
                    _id: payload.taskId,
                    orgId: '',
                    projectId,
                    number: payload.number ?? 0,
                    title: payload.title ?? 'New task',
                    status: payload.status ?? 'backlog',
                    priority: payload.priority ?? 'none',
                    reporterId: '',
                    labels: [],
                    estimateHours: 0,
                    blockedBy: [],
                    order: payload.order ?? 'a0',
                    version: payload.version ?? 1,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                };
                queryClient.setQueryData<TasksListResponse>(qKey, {
                    ...prev,
                    tasks: [...prev.tasks, newTask],
                });
            }
            continue;
        }

        if (idx >= 0) {
            const existing = prev.tasks[idx];
            if (typeof payload.version === 'number' && payload.version <= existing.version) {
                continue; // Discard stale or duplicate event
            }
            const nextTasks = [...prev.tasks];
            nextTasks[idx] = {
                ...existing,
                version: payload.version ?? existing.version,
                ...(payload.status !== undefined ? { status: payload.status } : {}),
                ...(payload.order !== undefined ? { order: payload.order } : {}),
                ...(payload.title !== undefined ? { title: payload.title } : {}),
                ...(payload.priority !== undefined ? { priority: payload.priority } : {}),
            };
            queryClient.setQueryData<TasksListResponse>(qKey, {
                ...prev,
                tasks: nextTasks,
            });
        }
    }

    if (event === 'task_updated') {
        queryClient.invalidateQueries({ queryKey: taskKeys.task(payload.taskId) });
    } else if (event === 'task_deleted') {
        queryClient.removeQueries({ queryKey: taskKeys.task(payload.taskId) });
    }
}

export function isDeltaSyncEnabled(
    envValue: unknown = (import.meta as unknown as { env?: Record<string, unknown> })?.env
        ?.VITE_SOCKET_DELTA_SYNC
): boolean {
    return String(envValue) === 'true';
}

export function mergeDeltaTasks(
    queryClient: QueryClient,
    projectId: string,
    deltaTasks: TaskDTO[]
): 'noop' | 'merged' | 'invalidated' {
    if (!Array.isArray(deltaTasks) || deltaTasks.length === 0) {
        return 'noop';
    }
    if (deltaTasks.length > 10) {
        queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
        return 'invalidated';
    }

    const byId = new Map(deltaTasks.map((t) => [t._id, t]));
    const matching = queryClient.getQueriesData<TasksListResponse>({
        queryKey: ['tasks', projectId],
    });

    for (const [qKey, prev] of matching) {
        if (!prev?.tasks) continue;
        const seen = new Set<string>();
        const nextTasks = prev.tasks.map((existing) => {
            const incoming = byId.get(existing._id);
            if (!incoming) return existing;
            seen.add(existing._id);
            if (typeof incoming.version === 'number' && incoming.version < existing.version) {
                return existing;
            }
            return incoming;
        });

        for (const t of deltaTasks) {
            if (!seen.has(t._id)) {
                nextTasks.push(t);
            }
        }

        queryClient.setQueryData<TasksListResponse>(qKey, {
            ...prev,
            tasks: nextTasks,
        });
    }

    for (const t of deltaTasks) {
        queryClient.setQueryData(taskKeys.task(t._id), t);
    }

    return 'merged';
}

// --- TanStack Query Hooks ---

export function useProjectsQuery(status?: 'active' | 'archived') {
    return useQuery({
        queryKey: taskKeys.projects(),
        queryFn: () => listProjects(status),
        staleTime: 30_000,
    });
}

export function useProjectQuery(id?: string) {
    return useQuery({
        queryKey: taskKeys.project(id || ''),
        queryFn: () => getProject(id!),
        enabled: Boolean(id),
    });
}

export function useCreateProjectMutation() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: createProject,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: taskKeys.projects() });
        },
    });
}

export function useUpdateProjectMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: { name?: string; description?: string; leadId?: string | null }) =>
            updateProject(projectId, payload),
        onSuccess: (project) => {
            qc.setQueryData(taskKeys.project(projectId), project);
            qc.invalidateQueries({ queryKey: taskKeys.projects() });
        },
    });
}

export function useArchiveProjectMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => archiveProject(projectId),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: taskKeys.projects() });
            qc.invalidateQueries({ queryKey: taskKeys.project(projectId) });
        },
    });
}

export function useTasksQuery(projectId?: string, filters: TaskFilters = {}) {
    return useQuery({
        queryKey: taskKeys.tasks(projectId || '', filters),
        queryFn: () => listTasks(projectId!, filters),
        enabled: Boolean(projectId),
        staleTime: 30_000,
    });
}

export function useOrgTasksQuery(filters: TaskFilters = {}) {
    return useQuery({
        queryKey: ['org-tasks', filters],
        queryFn: () => listOrgTasks(filters),
        staleTime: 30_000,
    });
}

export function useTaskQuery(taskId?: string) {
    return useQuery({
        queryKey: taskKeys.task(taskId || ''),
        queryFn: () => getTask(taskId!),
        enabled: Boolean(taskId),
    });
}

export function useCreateTaskMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (payload: Parameters<typeof createTask>[1]) => createTask(projectId, payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['tasks', projectId] });
            qc.invalidateQueries({ queryKey: taskKeys.blockerGraph(projectId) });
            qc.invalidateQueries({ queryKey: taskKeys.workload() });
        },
    });
}

export function useUpdateTaskMutation(projectId?: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateTask>[1] }) =>
            updateTask(id, payload),
        onSuccess: (updated) => {
            qc.setQueryData(taskKeys.task(updated._id), updated);
            if (projectId) {
                qc.invalidateQueries({ queryKey: ['tasks', projectId] });
            }
            qc.invalidateQueries({ queryKey: taskKeys.workload() });
        },
    });
}

export function useMoveTaskMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({
            taskId,
            toStatus,
            beforeId,
            afterId,
            expectedVersion,
        }: {
            taskId: string;
            toStatus: TaskStatus;
            beforeId?: string | null;
            afterId?: string | null;
            expectedVersion: number;
        }) => moveTask(taskId, { toStatus, beforeId, afterId, expectedVersion }),
        onMutate: async (vars) => {
            await qc.cancelQueries({ queryKey: ['tasks', projectId] });
            const snapshot = applyOptimisticTaskMove(qc, projectId, {
                taskId: vars.taskId,
                toStatus: vars.toStatus,
            });
            return { snapshot };
        },
        onError: (err: unknown, _vars, ctx) => {
            if (ctx?.snapshot) {
                for (const [qKey, prev] of ctx.snapshot) {
                    qc.setQueryData(qKey, prev);
                }
            }
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                'Could not move task — reverted to previous state';
            toast.error(msg);
        },
        onSuccess: (data) => {
            if (data.warnings?.length) {
                toast(data.warnings[0]);
            }
        },
        onSettled: (_data, _err, vars) => {
            qc.invalidateQueries({ queryKey: ['tasks', projectId] });
            qc.invalidateQueries({ queryKey: taskKeys.task(vars.taskId) });
            qc.invalidateQueries({ queryKey: taskKeys.blockerGraph(projectId) });
            qc.invalidateQueries({ queryKey: taskKeys.workload() });
        },
    });
}

export function useDeleteTaskMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => deleteTask(id),
        onSuccess: (_data, id) => {
            qc.invalidateQueries({ queryKey: ['tasks', projectId] });
            qc.removeQueries({ queryKey: taskKeys.task(id) });
            qc.invalidateQueries({ queryKey: taskKeys.blockerGraph(projectId) });
            qc.invalidateQueries({ queryKey: taskKeys.workload() });
        },
    });
}

export function useAddBlockerMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ taskId, blockerId }: { taskId: string; blockerId: string }) =>
            addBlocker(taskId, blockerId),
        onSuccess: (_data, vars) => {
            qc.invalidateQueries({ queryKey: taskKeys.task(vars.taskId) });
            qc.invalidateQueries({ queryKey: ['tasks', projectId] });
            qc.invalidateQueries({ queryKey: taskKeys.blockerGraph(projectId) });
        },
    });
}

export function useRemoveBlockerMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ taskId, blockerId }: { taskId: string; blockerId: string }) =>
            removeBlocker(taskId, blockerId),
        onSuccess: (_data, vars) => {
            qc.invalidateQueries({ queryKey: taskKeys.task(vars.taskId) });
            qc.invalidateQueries({ queryKey: ['tasks', projectId] });
            qc.invalidateQueries({ queryKey: taskKeys.blockerGraph(projectId) });
        },
    });
}

export function useAddTaskGateMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ taskId, workflowId }: { taskId: string; workflowId: string }) =>
            addTaskGate(taskId, workflowId),
        onSuccess: (updated) => {
            qc.setQueryData(taskKeys.task(updated._id), updated);
            qc.invalidateQueries({ queryKey: ['tasks', projectId] });
        },
    });
}

export function useRemoveTaskGateMutation(projectId: string) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (taskId: string) => removeTaskGate(taskId),
        onSuccess: (updated) => {
            qc.setQueryData(taskKeys.task(updated._id), updated);
            qc.invalidateQueries({ queryKey: ['tasks', projectId] });
        },
    });
}

export function useBlockerGraphQuery(projectId?: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: taskKeys.blockerGraph(projectId || ''),
        queryFn: () => getBlockerGraph(projectId!),
        enabled: Boolean(projectId) && (options?.enabled ?? true),
        staleTime: 30_000,
    });
}

export function useWorkloadQuery(weekStart?: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: taskKeys.workload(),
        queryFn: () => getWorkload(weekStart),
        enabled: options?.enabled ?? true,
        staleTime: 5 * 60_000,
    });
}

export function useUpdateCapacityMutation() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ userId, capacityHours }: { userId: string; capacityHours: number }) =>
            updateMemberCapacity(userId, capacityHours),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: taskKeys.workload() });
        },
    });
}
