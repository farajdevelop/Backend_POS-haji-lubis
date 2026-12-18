import { Router } from 'express';
import * as productController from '../controllers/productController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticateToken);

router.get('/', productController.listProducts);
router.get('/barcode/:barcode', productController.getProductByBarcode);
router.get('/:id', productController.getProductById);

router.post('/', authorizeRoles('Pemilik/Admin'), productController.createProduct);
router.put('/:id', authorizeRoles('Pemilik/Admin'), productController.updateProduct);
router.delete('/:id', authorizeRoles('Pemilik/Admin'), productController.deleteProduct);

export default router;
