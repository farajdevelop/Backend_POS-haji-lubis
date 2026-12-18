/**
 * Mengirim respons sukses sesuai standar envelope API_SPECH.md:
 * { success: true, message, data, meta: { timestamp, ... } }
 */
export const sendSuccess = (
  res,
  statusCode = 200,
  message = 'Berhasil',
  data = null,
  meta = {}
) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  });
};

/**
 * Mengirim respons error sesuai standar envelope API_SPECH.md:
 * { success: false, message, data: null, meta: { errorCode, timestamp, details } }
 */
export const sendError = (
  res,
  statusCode = 500,
  message = 'Terjadi kesalahan pada server',
  errorCode = 'INTERNAL_SERVER_ERROR',
  details = []
) => {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    meta: {
      errorCode,
      timestamp: new Date().toISOString(),
      details,
    },
  });
};
