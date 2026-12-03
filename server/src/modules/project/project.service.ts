import { Request } from 'express';
import { Project, IProject, ProjectStatus } from './project.model';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const AppError = require('../../utils/AppError');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const User = require('../auth/user.model');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createAuditLog } = require('../audit/audit.service');

async function ensureActiveOrgMember(userId: string, orgId: string): Promise<void> {
    const exists = await User.exists({
        _id: userId,
        isActive: true,
        'organizations.orgId': orgId,
    });
    if (!exists) {
        throw new AppError(
            'User must be an active member of this organization',
            400,
            'INVALID_ORG_MEMBER'
        );
    }
}

export interface CreateProjectInput {
    orgId: string;
    actorId: string;
    key: string;
    name: string;
    description?: string;
    leadId?: string;
    req?: Request | null;
}

export async function createProject(input: CreateProjectInput): Promise<IProject> {
    const { orgId, actorId, key, name, description, leadId, req = null } = input;

    if (leadId) {
        await ensureActiveOrgMember(leadId, orgId);
    }

    const existing = await Project.findOne({ orgId, key }).select('_id').lean();
    if (existing) {
        throw new AppError(`Project key "${key}" already exists in this organization`, 409, 'PROJECT_KEY_EXISTS');
    }

    const project = await Project.create({
        orgId,
        key,
        name,
        description: description ?? '',
        leadId: leadId ?? null,
        createdBy: actorId,
    });

    await createAuditLog({
        orgId,
        actorId,
        action: 'PROJECT_CREATED',
        entityType: 'PROJECT',
        entityId: project._id,
        details: { key: project.key, name: project.name },
        req,
    });

    return project;
}

export async function listProjects(orgId: string, status?: ProjectStatus) {
    const filter: Record<string, unknown> = { orgId };
    if (status) {
        filter.status = status;
    }
    return Project.find(filter).sort({ createdAt: -1 }).lean();
}

export async function getProjectById(projectId: string, orgId: string) {
    const project = await Project.findOne({ _id: projectId, orgId }).lean();
    if (!project) {
        throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }
    return project;
}

export interface UpdateProjectInput {
    projectId: string;
    orgId: string;
    actorId: string;
    updates: {
        name?: string;
        description?: string;
        leadId?: string | null;
    };
    req?: Request | null;
}

export async function updateProject(input: UpdateProjectInput): Promise<IProject> {
    const { projectId, orgId, actorId, updates, req = null } = input;

    if (updates.leadId) {
        await ensureActiveOrgMember(updates.leadId, orgId);
    }

    const setFields: Record<string, unknown> = {};
    if (updates.name !== undefined) setFields.name = updates.name;
    if (updates.description !== undefined) setFields.description = updates.description;
    if (updates.leadId !== undefined) setFields.leadId = updates.leadId;

    const updated = await Project.findOneAndUpdate(
        { _id: projectId, orgId },
        { $set: setFields },
        { new: true }
    );

    if (!updated) {
        throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    await createAuditLog({
        orgId,
        actorId,
        action: 'PROJECT_UPDATED',
        entityType: 'PROJECT',
        entityId: updated._id,
        details: { updatedFields: Object.keys(setFields) },
        req,
    });

    return updated;
}

export async function archiveProject(
    projectId: string,
    orgId: string,
    actorId: string,
    req: Request | null = null
): Promise<IProject> {
    const updated = await Project.findOneAndUpdate(
        { _id: projectId, orgId, status: 'active' },
        { $set: { status: 'archived', archivedAt: new Date() } },
        { new: true }
    );

    if (!updated) {
        const exists = await Project.findOne({ _id: projectId, orgId }).select('status').lean();
        if (!exists) {
            throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
        }
        throw new AppError('Project is already archived', 409, 'ALREADY_ARCHIVED');
    }

    await createAuditLog({
        orgId,
        actorId,
        action: 'PROJECT_ARCHIVED',
        entityType: 'PROJECT',
        entityId: updated._id,
        details: { key: updated.key },
        req,
    });

    return updated;
}
