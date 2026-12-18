import { Router } from 'express';
import * as whatsappController from '../controllers/whatsappController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticateToken);
router.use(authorizeRoles('Pemilik/Admin'));

router.get('/config', whatsappController.getConfig);
router.put('/config', whatsappController.updateConfig);
router.get('/logs', whatsappController.listLogs);
router.post('/logs', whatsappController.createManualLog);
router.delete('/logs', whatsappController.clearLogs);

export default router;
