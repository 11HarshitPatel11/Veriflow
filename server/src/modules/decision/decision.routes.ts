import path from 'path';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { TenantRequest } from '../../types/tenantRequest';
import { objectIdSchema } from '../project/project.schemas';
import { Project } from '../project/project.model';
import { Task } from '../task/task.model';

const srcDir = path.resolve(__dirname, '../../../src');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { protect } = require(path.join(srcDir, 'middlewares/auth.middleware'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { tenantGuard } = require(path.join(srcDir, 'middlewares/tenant.middleware'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const validate = require(path.join(srcDir, 'middlewares/validate.middleware'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Comment = require(path.join(srcDir, 'modules/comment/comment.model'));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Workflow = require(path.join(srcDir, 'modules/workflow/workflow.model'));

const listDecisionsSchema = z.object({
    params: z.object({}).strict().optional(),
    body: z.object({}).strict().optional(),
    query: z
        .object({
            projectId: objectIdSchema.optional(),
            workflowId: objectIdSchema.optional(),
            authorId: objectIdSchema.optional(),
            from: z.string().datetime().optional(),
            to: z.string().datetime().optional(),
            q: z.string().trim().min(1).max(200).optional(),
            cursor: objectIdSchema.optional(),
            limit: z.coerce.number().int().min(1).max(100).optional(),
        })
        .strict(),
});

async function listDecisionsController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const orgId = tReq.orgId!;
        const {
            projectId,
            workflowId,
            authorId,
            from,
            to,
            q,
            cursor,
            limit = 25,
        } = tReq.query as {
            projectId?: string;
            workflowId?: string;
            authorId?: string;
            from?: string;
            to?: string;
            q?: string;
            cursor?: string;
            limit?: number;
        };

        const filter: Record<string, unknown> = {
            orgId,
            isDecision: true,
            isDeleted: false,
        };

        if (workflowId) {
            filter.entityType = 'WORKFLOW';
            filter.workflowId = workflowId;
        }
        if (authorId) filter.authorId = authorId;
        if (from || to) {
            const range: Record<string, Date> = {};
            if (from) range.$gte = new Date(from);
            if (to) range.$lte = new Date(to);
            filter.updatedAt = range;
        }

        const comments = await Comment.find(filter)
            .populate('authorId', 'name email')
            .sort({ updatedAt: -1, _id: -1 })
            .lean();

        const taskIds = comments
            .filter((c: { entityType?: string; taskId?: unknown }) => c.entityType === 'TASK' && c.taskId)
            .map((c: { taskId: unknown }) => c.taskId);
        const workflowIds = comments
            .filter((c: { entityType?: string; workflowId?: unknown }) => c.entityType !== 'TASK' && c.workflowId)
            .map((c: { workflowId: unknown }) => c.workflowId);

        const [tasks, workflows] = await Promise.all([
            taskIds.length > 0
                ? Task.find({ _id: { $in: taskIds }, orgId, archivedAt: null })
                      .select('_id projectId number title')
                      .lean()
                : [],
            workflowIds.length > 0
                ? Workflow.find({ _id: { $in: workflowIds }, orgId })
                      .select('_id title type')
                      .lean()
                : [],
        ]);

        const projectIds = [...new Set(tasks.map((t) => String(t.projectId)))];
        const projects =
            projectIds.length > 0
                ? await Project.find({ _id: { $in: projectIds }, orgId })
                      .select('_id key name')
                      .lean()
                : [];

        const projectMap = new Map(projects.map((p) => [String(p._id), p]));
        const taskMap = new Map(tasks.map((t) => [String(t._id), t]));
        interface WorkflowLean {
            _id: unknown;
            title: string;
            type: string;
        }
        const workflowMap = new Map<string, WorkflowLean>(
            (workflows as WorkflowLean[]).map((w) => [String(w._id), w])
        );

        interface UnifiedDecision {
            id: string;
            type: 'task' | 'workflow';
            entityId: string;
            entityTitle: string;
            entityKey: string;
            authorId: string;
            authorName: string;
            message: string;
            pinnedAt: Date;
            projectId: string | null;
            projectName: string | null;
        }

        let unified: UnifiedDecision[] = comments
            .map((c: {
                _id: unknown;
                entityType?: string;
                taskId?: unknown;
                workflowId?: unknown;
                authorId?: { _id?: unknown; name?: string } | unknown;
                message: string;
                updatedAt?: Date;
                createdAt?: Date;
            }): UnifiedDecision | null => {
                const isTask = c.entityType === 'TASK';
                const authorObj = c.authorId as { _id?: unknown; name?: string } | null;
                const authorIdStr = authorObj?._id ? String(authorObj._id) : String(c.authorId || '');
                const authorName = authorObj?.name || 'Unknown';
                const pinnedAt = c.updatedAt || c.createdAt || new Date();

                if (isTask) {
                    const task = taskMap.get(String(c.taskId));
                    if (!task) return null;
                    const proj = projectMap.get(String(task.projectId));
                    return {
                        id: String(c._id),
                        type: 'task' as const,
                        entityId: String(task._id),
                        entityTitle: task.title,
                        entityKey: proj ? `${proj.key}-${task.number}` : `#${task.number}`,
                        authorId: authorIdStr,
                        authorName,
                        message: c.message,
                        pinnedAt,
                        projectId: proj ? String(proj._id) : String(task.projectId),
                        projectName: proj ? proj.name : '',
                    };
                }

                const wf = workflowMap.get(String(c.workflowId));
                if (!wf) return null;
                return {
                    id: String(c._id),
                    type: 'workflow' as const,
                    entityId: String(wf._id),
                    entityTitle: wf.title,
                    entityKey: wf.type || 'WORKFLOW',
                    authorId: authorIdStr,
                    authorName,
                    message: c.message,
                    pinnedAt,
                    projectId: null,
                    projectName: null,
                };
            })
            .filter((item: UnifiedDecision | null): item is UnifiedDecision => item !== null);

        if (projectId) {
            unified = unified.filter((d) => d.projectId === projectId);
        }

        if (q) {
            const needle = q.toLowerCase();
            unified = unified.filter(
                (d) =>
                    d.message.toLowerCase().includes(needle) ||
                    d.entityTitle.toLowerCase().includes(needle) ||
                    d.entityKey.toLowerCase().includes(needle)
            );
        }

        let startIndex = 0;
        if (cursor) {
            const idx = unified.findIndex((d) => d.id === cursor);
            if (idx >= 0) startIndex = idx + 1;
        }

        const pageLimit = Number(limit) || 25;
        const page = unified.slice(startIndex, startIndex + pageLimit);
        const hasMore = startIndex + pageLimit < unified.length;
        const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].id : null;

        res.status(200).json({
            status: 'success',
            data: { decisions: page, nextCursor },
        });
    } catch (err) {
        next(err);
    }
}

const router = Router();
router.use(protect, tenantGuard);
router.get('/', validate(listDecisionsSchema), listDecisionsController);

export = router;
