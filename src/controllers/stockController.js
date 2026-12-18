import * as stockService from '../services/stockService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * GET /api/v1/stock/mutations
 */
export const listMutations = async (req, res, next) => {
  try {
    const { items, meta } = await stockService.listMutations(req.query);
    return sendSuccess(res, 200, 'Riwayat mutasi stok berhasil dimuat', items, meta);
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/stock/inbound
 */
export const recordInbound = async (req, res, next) => {
  try {
    const data = await stockService.recordInbound(req.body || {}, req.user);
    return sendSuccess(res, 201, 'Barang masuk berhasil dicatat', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/stock/opname
 */
export const recordOpname = async (req, res, next) => {
  try {
    const data = await stockService.recordOpname(req.body || {}, req.user);
    return sendSuccess(res, 200, 'Penyesuaian stok fisik berhasil dicatat', data);
  } catch (error) {
    return next(error);
  }
};
