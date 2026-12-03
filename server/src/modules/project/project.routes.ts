import { Router } from 'express';
import {
    createProjectSchema,
    listProjectsSchema,
    projectIdParamSchema,
    updateProjectSchema,
} from './project.schemas';
import {
    createProjectController,
    listProjectsController,
    getProjectController,
    updateProjectController,
    archiveProjectController,
} from './project.controller';
import {
    createTaskSchema,
    listTasksSchema,
} from '../task/task.schemas';
import {
    createTaskController,
    listTasksController,
    getBlockerGraphController,
} from '../task/task.controller';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { tenantGuard } = require('../../middlewares/tenant.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const validate = require('../../middlewares/validate.middleware');

const router = Router();

router.use(protect, tenantGuard);

router
    .route('/')
    .get(validate(listProjectsSchema), listProjectsController)
    .post(restrictTo('ADMIN', 'MANAGER'), validate(createProjectSchema), createProjectController);

router
    .route('/:id')
    .get(validate(projectIdParamSchema), getProjectController)
    .patch(restrictTo('ADMIN', 'MANAGER'), validate(updateProjectSchema), updateProjectController);

router.post(
    '/:id/archive',
    restrictTo('ADMIN', 'MANAGER'),
    validate(projectIdParamSchema),
    archiveProjectController
);

// Project-scoped Task routes
router
    .route('/:id/tasks')
    .get(validate(listTasksSchema), listTasksController)
    .post(validate(createTaskSchema), createTaskController);

router.get(
    '/:id/blocker-graph',
    validate(projectIdParamSchema),
    getBlockerGraphController
);

export = router;
