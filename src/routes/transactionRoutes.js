import { Router } from 'express';
import * as transactionController from '../controllers/transactionController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticateToken);

router.get('/', transactionController.listTransactions);
router.get('/:id', transactionController.getTransactionById);
router.post('/', transactionController.checkout);
router.post(
  '/:id/cancel',
  authorizeRoles('Pemilik/Admin'),
  transactionController.cancelTransaction
);

export default router;
