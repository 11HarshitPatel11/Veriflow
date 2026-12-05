import { Request, Response, NextFunction } from 'express';
import { TenantRequest, UserRole } from '../../types/tenantRequest';
import { Task } from './task.model';
import { Project } from '../project/project.model';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const AppError = require('../../utils/AppError');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Comment = require('../comment/comment.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const User = require('../auth/user.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createAuditLog } = require('../audit/audit.service');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { notifyUser } = require('../notification/notification.service');

export async function createTaskCommentController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const taskId = tReq.params.id as string;
        const orgId = tReq.orgId!;
        const userId = tReq.user!._id.toString();
        const { message, isDecision = false } = tReq.body as {
            message: string;
            isDecision?: boolean;
        };

        const task = await Task.findOne({ _id: taskId, orgId, archivedAt: null })
            .select('_id projectId number')
            .lean();
        if (!task) {
            throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
        }

        const comment = await Comment.create({
            entityType: 'TASK',
            taskId,
            orgId,
            authorId: userId,
            message: message.trim(),
            isDecision: Boolean(isDecision),
        });

        await comment.populate('authorId', 'name email avatar');

        const mentionRegex = /@(\w+)/g;
        const mentionNames: string[] = [];
        let match: RegExpExecArray | null;
        while ((match = mentionRegex.exec(message)) !== null) {
            mentionNames.push(match[1]);
        }

        if (mentionNames.length > 0) {
            const mentionedUsers = await User.find({
                name: { $in: mentionNames.map((m) => new RegExp(`^${m}$`, 'i')) },
                'organizations.orgId': orgId,
                isActive: true,
            });

            if (mentionedUsers.length > 0) {
                const project = await Project.findOne({ _id: task.projectId, orgId })
                    .select('key')
                    .lean();
                const link = project
                    ? `/projects/${task.projectId.toString()}?task=${project.key}-${task.number}`
                    : `/projects/${task.projectId.toString()}`;

                for (const u of mentionedUsers) {
                    if (u._id.toString() !== userId) {
                        await notifyUser(
                            u._id.toString(),
                            orgId,
                            `${comment.authorId.name} mentioned you in a task comment`,
                            link,
                            'INFO',
                            null,
                            null,
                            'normal',
                            `task:${taskId}`,
                            project ? `${project.key}-${task.number}` : task.title
                        );
                    }
                }
                comment.mentions = mentionedUsers.map((u: { _id: unknown }) => u._id);
                await comment.save();
            }
        }

        await createAuditLog({
            orgId,
            actorId: userId,
            action: 'CREATE_COMMENT',
            entityType: 'TASK',
            entityId: taskId,
            details: {
                commentId: comment._id,
                isDecision: Boolean(isDecision),
                messageSnippet: message.substring(0, 50),
            },
            req: tReq,
        });

        res.status(201).json(comment);
    } catch (err) {
        next(err);
    }
}

export async function getTaskCommentsController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const taskId = tReq.params.id as string;
        const orgId = tReq.orgId!;
        const page = tReq.query.page ? Number(tReq.query.page) : 1;
        const limit = tReq.query.limit ? Number(tReq.query.limit) : 50;

        const exists = await Task.exists({ _id: taskId, orgId, archivedAt: null });
        if (!exists) {
            throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');
        }

        const comments = await Comment.find({
            taskId,
            orgId,
            entityType: 'TASK',
            isDeleted: false,
        })
            .populate('authorId', 'name email avatar')
            .sort({ createdAt: 1 })
            .skip((page - 1) * limit)
            .limit(limit);

        res.status(200).json(comments);
    } catch (err) {
        next(err);
    }
}

export async function updateTaskCommentController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const taskId = tReq.params.id as string;
        const commentId = tReq.params.commentId as string;
        const orgId = tReq.orgId!;
        const userId = tReq.user!._id.toString();
        const userRole = tReq.userRole as UserRole;
        const { message, isDecision } = tReq.body as {
            message?: string;
            isDecision?: boolean;
        };

        const comment = await Comment.findOne({
            _id: commentId,
            taskId,
            orgId,
            entityType: 'TASK',
            isDeleted: false,
        });

        if (!comment) {
            throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
        }

        const isAuthor = comment.authorId.toString() === userId;
        const isPrivileged = userRole === 'ADMIN' || userRole === 'MANAGER';

        if (message !== undefined && !isAuthor) {
            throw new AppError('Not authorized to edit this comment', 403, 'FORBIDDEN');
        }
        if (isDecision !== undefined && !isAuthor && !isPrivileged) {
            throw new AppError('Not authorized to pin/unpin this comment', 403, 'FORBIDDEN');
        }

        if (message !== undefined) {
            comment.message = message.trim();
            comment.isEdited = true;
        }
        if (isDecision !== undefined) {
            comment.isDecision = isDecision;
        }

        await comment.save();
        await comment.populate('authorId', 'name email avatar');

        await createAuditLog({
            orgId,
            actorId: userId,
            action: 'UPDATE_COMMENT',
            entityType: 'TASK',
            entityId: taskId,
            details: {
                commentId: comment._id,
                isDecision: comment.isDecision,
            },
            req: tReq,
        });

        res.status(200).json(comment);
    } catch (err) {
        next(err);
    }
}

export async function deleteTaskCommentController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const taskId = tReq.params.id as string;
        const commentId = tReq.params.commentId as string;
        const orgId = tReq.orgId!;
        const userId = tReq.user!._id.toString();
        const userRole = tReq.userRole as UserRole;

        const comment = await Comment.findOne({
            _id: commentId,
            taskId,
            orgId,
            entityType: 'TASK',
            isDeleted: false,
        });

        if (!comment) {
            throw new AppError('Comment not found', 404, 'COMMENT_NOT_FOUND');
        }

        const isAuthor = comment.authorId.toString() === userId;
        const isPrivileged = userRole === 'ADMIN' || userRole === 'MANAGER';
        if (!isAuthor && !isPrivileged) {
            throw new AppError('Not authorized to delete this comment', 403, 'FORBIDDEN');
        }

        comment.isDeleted = true;
        await comment.save();

        await createAuditLog({
            orgId,
            actorId: userId,
            action: 'DELETE_COMMENT',
            entityType: 'TASK',
            entityId: taskId,
            details: { commentId: comment._id },
            req: tReq,
        });

        res.status(200).json({ message: 'Comment deleted' });
    } catch (err) {
        next(err);
    }
}
