import { Router } from 'express';
import * as stockController from '../controllers/stockController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticateToken);
router.use(authorizeRoles('Pemilik/Admin'));

router.get('/mutations', stockController.listMutations);
router.post('/inbound', stockController.recordInbound);
router.post('/opname', stockController.recordOpname);

export default router;
