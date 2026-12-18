import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * POST /api/v1/auth/login
 */
export const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body || {});
    return sendSuccess(
      res,
      200,
      `Login berhasil. Selamat datang, ${result.user.full_name}!`,
      result
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/auth/logout
 */
export const logout = async (req, res, next) => {
  try {
    await authService.logout(req.user);
    return sendSuccess(res, 200, 'Logout berhasil dicatat', null);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/auth/me
 */
export const getMe = async (req, res, next) => {
  try {
    const user = await authService.getProfile(req.user.id);
    return sendSuccess(res, 200, 'Profil pengguna berhasil dimuat', user);
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/auth/password
 */
export const changePassword = async (req, res, next) => {
  try {
    await authService.changePassword(req.user.id, req.body || {});
    return sendSuccess(res, 200, 'Kata sandi berhasil diperbarui', null);
  } catch (error) {
    return next(error);
  }
};
