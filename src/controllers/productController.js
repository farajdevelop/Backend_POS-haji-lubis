import * as productService from '../services/productService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * GET /api/v1/categories
 */
export const getCategories = async (_req, res, next) => {
  try {
    const data = await productService.getCategories();
    return sendSuccess(res, 200, 'Daftar kategori berhasil dimuat', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/products
 */
export const listProducts = async (req, res, next) => {
  try {
    const { items, meta } = await productService.listProducts(req.query);
    return sendSuccess(res, 200, 'Daftar produk berhasil dimuat', items, meta);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/products/barcode/:barcode
 */
export const getProductByBarcode = async (req, res, next) => {
  try {
    const data = await productService.getProductByBarcode(req.params.barcode);
    return sendSuccess(res, 200, 'Produk ditemukan', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/products/:id
 */
export const getProductById = async (req, res, next) => {
  try {
    const data = await productService.getProductById(req.params.id);
    return sendSuccess(res, 200, 'Detail produk berhasil dimuat', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/products
 */
export const createProduct = async (req, res, next) => {
  try {
    const data = await productService.createProduct(req.body || {}, req.user);
    return sendSuccess(res, 201, 'Produk baru berhasil ditambahkan', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/v1/products/:id
 */
export const updateProduct = async (req, res, next) => {
  try {
    const data = await productService.updateProduct(
      req.params.id,
      req.body || {},
      req.user
    );
    return sendSuccess(res, 200, 'Data produk berhasil diperbarui', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/v1/products/:id
 */
export const deleteProduct = async (req, res, next) => {
  try {
    const data = await productService.deleteProduct(req.params.id, req.user);
    return sendSuccess(res, 200, 'Produk berhasil dihapus', data);
  } catch (error) {
    return next(error);
  }
};
