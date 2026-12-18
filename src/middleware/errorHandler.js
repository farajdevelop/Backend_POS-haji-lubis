import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';

const MYSQL_CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'PROTOCOL_CONNECTION_LOST',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
]);

/**
 * Global error handler middleware.
 * Menangani AppError, error JSON body, error MySQL, dan error tak terduga
 * tanpa membocorkan stack trace di mode production.
 */
export const errorHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.errorCode, err.details);
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(
      res,
      400,
      'Format JSON pada request body tidak valid',
      'INVALID_JSON',
      []
    );
  }

  if (err && MYSQL_CONNECTION_ERROR_CODES.has(err.code)) {
    console.error(`[DB_CONNECTION_ERROR] ${err.code}: ${err.message}`);
    return sendError(
      res,
      503,
      'Koneksi ke database MySQL gagal atau belum tersedia',
      'DATABASE_CONNECTION_ERROR',
      env.isProduction ? [] : [{ code: err.code }]
    );
  }

  if (err && err.code === 'ER_DUP_ENTRY') {
    return sendError(
      res,
      409,
      'Data sudah terdaftar (duplikat)',
      'DUPLICATE_ENTRY',
      []
    );
  }

  console.error('[UNHANDLED_ERROR]', err);

  return sendError(
    res,
    500,
    'Terjadi kesalahan internal pada server',
    'INTERNAL_SERVER_ERROR',
    env.isProduction ? [] : [{ message: err?.message || 'Unknown error' }]
  );
};
