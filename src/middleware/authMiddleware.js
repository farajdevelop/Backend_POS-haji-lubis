import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Middleware autentikasi JWT Bearer token.
 * Menyimpan payload user terverifikasi pada req.user.
 */
export const authenticateToken = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(
      new AppError(401, 'Token autentikasi tidak ditemukan', 'UNAUTHORIZED')
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(
      new AppError(401, 'Token autentikasi tidak valid', 'UNAUTHORIZED')
    );
  }

  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    req.user = {
      id: decoded.sub,
      username: decoded.username,
      user_role: decoded.user_role,
      full_name: decoded.full_name,
    };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(
        new AppError(
          401,
          'Sesi login telah berakhir, silakan login kembali',
          'TOKEN_EXPIRED'
        )
      );
    }

    return next(
      new AppError(401, 'Token autentikasi tidak valid', 'INVALID_TOKEN')
    );
  }
};
