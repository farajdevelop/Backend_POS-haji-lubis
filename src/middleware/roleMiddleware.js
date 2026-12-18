import { AppError } from '../utils/AppError.js';

/**
 * Middleware RBAC untuk membatasi akses berdasarkan user_role.
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError(401, 'Autentikasi diperlukan', 'UNAUTHORIZED')
      );
    }

    if (!allowedRoles.includes(req.user.user_role)) {
      return next(
        new AppError(
          403,
          'Anda tidak memiliki hak akses untuk fitur ini',
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
};
