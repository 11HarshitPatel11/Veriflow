import { Request, Response, NextFunction } from 'express';
import { TenantRequest } from '../../types/tenantRequest';
import * as projectService from './project.service';
import { ProjectStatus } from './project.model';

export async function createProjectController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const project = await projectService.createProject({
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            key: tReq.body.key,
            name: tReq.body.name,
            description: tReq.body.description,
            leadId: tReq.body.leadId,
            req: tReq,
        });
        res.status(201).json({ status: 'success', data: { project } });
    } catch (err) {
        next(err);
    }
}

export async function listProjectsController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const status = tReq.query.status as ProjectStatus | undefined;
        const projects = await projectService.listProjects(tReq.orgId!, status);
        res.status(200).json({ status: 'success', data: { projects } });
    } catch (err) {
        next(err);
    }
}

export async function getProjectController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const project = await projectService.getProjectById(tReq.params.id as string, tReq.orgId!);
        res.status(200).json({ status: 'success', data: { project } });
    } catch (err) {
        next(err);
    }
}

export async function updateProjectController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const project = await projectService.updateProject({
            projectId: tReq.params.id as string,
            orgId: tReq.orgId!,
            actorId: tReq.user!._id.toString(),
            updates: tReq.body,
            req: tReq,
        });
        res.status(200).json({ status: 'success', data: { project } });
    } catch (err) {
        next(err);
    }
}

export async function archiveProjectController(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const tReq = req as TenantRequest;
    try {
        const project = await projectService.archiveProject(
            tReq.params.id as string,
            tReq.orgId!,
            tReq.user!._id.toString(),
            tReq
        );
        res.status(200).json({ status: 'success', data: { project } });
    } catch (err) {
        next(err);
    }
}
