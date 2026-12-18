import * as transactionService from '../services/transactionService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * GET /api/v1/transactions
 */
export const listTransactions = async (req, res, next) => {
  try {
    const { items, meta } = await transactionService.listTransactions(req.query);
    return sendSuccess(res, 200, 'Riwayat transaksi berhasil dimuat', items, meta);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/transactions/:id
 */
export const getTransactionById = async (req, res, next) => {
  try {
    const data = await transactionService.getTransactionById(req.params.id);
    return sendSuccess(res, 200, 'Detail transaksi berhasil dimuat', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/transactions
 */
export const checkout = async (req, res, next) => {
  try {
    const data = await transactionService.checkout(req.body || {}, req.user);
    return sendSuccess(
      res,
      201,
      `Transaksi ${data.id} berhasil diselesaikan`,
      data
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/transactions/:id/cancel
 */
export const cancelTransaction = async (req, res, next) => {
  try {
    const data = await transactionService.cancelTransaction(
      req.params.id,
      req.body || {},
      req.user
    );
    return sendSuccess(
      res,
      200,
      `Transaksi ${data.id} berhasil dibatalkan dan stok dikembalikan`,
      data
    );
  } catch (error) {
    return next(error);
  }
};
