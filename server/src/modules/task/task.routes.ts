import { Router } from 'express';
import {
    taskIdParamSchema,
    updateTaskSchema,
    moveTaskSchema,
    addBlockerSchema,
    removeBlockerSchema,
} from './task.schemas';
import {
    getTaskController,
    updateTaskController,
    moveTaskController,
    archiveTaskController,
    addBlockerController,
    removeBlockerController,
} from './task.controller';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { protect } = require('../../middlewares/auth.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { tenantGuard } = require('../../middlewares/tenant.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const validate = require('../../middlewares/validate.middleware');

const router = Router();

router.use(protect, tenantGuard);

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

export = router;
