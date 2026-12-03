import { Router } from 'express';
import { getWorkloadController, workloadQuerySchema } from './workload.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { protect } = require('../../middlewares/auth.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { tenantGuard } = require('../../middlewares/tenant.middleware');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const validate = require('../../middlewares/validate.middleware');

const router = Router();

router.use(protect, tenantGuard);
router.get('/', validate(workloadQuerySchema), getWorkloadController);

export = router;
