import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import productRoutes from './productRoutes.js';
import transactionRoutes from './transactionRoutes.js';
import stockRoutes from './stockRoutes.js';
import reportRoutes from './reportRoutes.js';
import whatsappRoutes from './whatsappRoutes.js';
import userRoutes from './userRoutes.js';
import * as productController from '../controllers/productController.js';
import * as userController from '../controllers/userController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.get('/categories', authenticateToken, productController.getCategories);
router.use('/products', productRoutes);
router.use('/transactions', transactionRoutes);
router.use('/stock', stockRoutes);
router.use('/reports', reportRoutes);
router.use('/whatsapp', whatsappRoutes);
router.use('/users', userRoutes);
router.get(
  '/audit-logs',
  authenticateToken,
  authorizeRoles('Pemilik/Admin'),
  userController.listAuditLogs
);

export default router;
