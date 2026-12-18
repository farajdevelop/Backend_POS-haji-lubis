import { sendError } from '../utils/response.js';

/**
 * Middleware 404 untuk route yang tidak ditemukan.
 */
export const notFoundHandler = (req, res) => {
  return sendError(
    res,
    404,
    `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
    'NOT_FOUND',
    []
  );
};
