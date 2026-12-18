/**
 * Custom error class untuk error operasional API yang terstruktur.
 */
export class AppError extends Error {
  constructor(statusCode, message, errorCode = 'APP_ERROR', details = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}
