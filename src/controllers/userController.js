import * as userService from '../services/userService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * GET /api/v1/users
 */
export const listUsers = async (_req, res, next) => {
  try {
    const data = await userService.listUsers();
    return sendSuccess(res, 200, 'Daftar pengguna berhasil dimuat', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/users
 */
export const createUser = async (req, res, next) => {
  try {
    const data = await userService.createUser(req.body || {}, req.user);
    return sendSuccess(res, 201, 'Pengguna baru berhasil dibuat', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/users/:id/status
 */
export const updateUserStatus = async (req, res, next) => {
  try {
    const data = await userService.updateUserStatus(
      req.params.id,
      req.body || {},
      req.user
    );
    return sendSuccess(res, 200, 'Status pengguna berhasil diperbarui', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/users/:id/password
 */
export const resetUserPassword = async (req, res, next) => {
  try {
    const data = await userService.resetUserPassword(
      req.params.id,
      req.body || {},
      req.user
    );
    return sendSuccess(res, 200, 'Kata sandi pengguna berhasil diperbarui', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/audit-logs
 */
export const listAuditLogs = async (req, res, next) => {
  try {
    const data = await userService.listAuditLogs(req.query);
    return sendSuccess(res, 200, 'Riwayat audit log berhasil dimuat', data);
  } catch (error) {
    return next(error);
  }
};
