import { Router } from 'express';
import * as userController from '../controllers/userController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticateToken);
router.use(authorizeRoles('Pemilik/Admin'));

router.get('/', userController.listUsers);
router.post('/', userController.createUser);
router.patch('/:id/status', userController.updateUserStatus);
router.patch('/:id/password', userController.resetUserPassword);

export default router;
