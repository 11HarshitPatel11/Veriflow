import { Router } from 'express';
import {
    taskIdParamSchema,
    updateTaskSchema,
    moveTaskSchema,
    addBlockerSchema,
    removeBlockerSchema,
    createTaskCommentSchema,
    listTaskCommentsSchema,
    updateTaskCommentSchema,
    taskCommentIdParamSchema,
    addGateSchema,
    listOrgTasksSchema,
} from './task.schemas';
import {
    listOrgTasksController,
    getTaskController,
    updateTaskController,
    moveTaskController,
    archiveTaskController,
    addBlockerController,
    removeBlockerController,
} from './task.controller';
import {
    createTaskCommentController,
    getTaskCommentsController,
    updateTaskCommentController,
    deleteTaskCommentController,
} from './taskComment.service';
import {
    addTaskGateController,
    removeTaskGateController,
} from './gate.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { protect, restrictTo } = require('../../middlewares/auth.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { tenantGuard } = require('../../middlewares/tenant.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const validate = require('../../middlewares/validate.middleware');

const router = Router();

router.use(protect, tenantGuard);

router.get('/', validate(listOrgTasksSchema), listOrgTasksController);

router
    .route('/:id')
    .get(validate(taskIdParamSchema), getTaskController)
    .patch(validate(updateTaskSchema), updateTaskController)
    .delete(validate(taskIdParamSchema), archiveTaskController);

router.patch('/:id/move', validate(moveTaskSchema), moveTaskController);
router.post('/:id/blockers', validate(addBlockerSchema), addBlockerController);
router.delete(
    '/:id/blockers/:blockerId',
    validate(removeBlockerSchema),
    removeBlockerController
);

router
    .route('/:id/comments')
    .get(validate(listTaskCommentsSchema), getTaskCommentsController)
    .post(validate(createTaskCommentSchema), createTaskCommentController);

router
    .route('/:id/comments/:commentId')
    .put(validate(updateTaskCommentSchema), updateTaskCommentController)
    .delete(validate(taskCommentIdParamSchema), deleteTaskCommentController);

router
    .route('/:id/gate')
    .post(restrictTo('ADMIN', 'MANAGER'), validate(addGateSchema), addTaskGateController)
    .delete(restrictTo('ADMIN', 'MANAGER'), validate(taskIdParamSchema), removeTaskGateController);

export = router;
