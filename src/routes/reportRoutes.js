import { Router } from 'express';
import * as reportController from '../controllers/reportController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticateToken);
router.use(authorizeRoles('Pemilik/Admin'));

router.get('/sales', reportController.getSalesReport);
router.get('/export', reportController.exportSalesReport);

export default router;
