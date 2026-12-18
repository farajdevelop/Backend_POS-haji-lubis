import { AppError } from './AppError.js';

/**
 * Memastikan nilai adalah string non-kosong setelah trim.
 */
export const requireNonEmptyString = (value, fieldName) => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(
      400,
      `Field '${fieldName}' wajib diisi dan tidak boleh kosong`,
      'VALIDATION_ERROR',
      [{ field: fieldName, message: 'Wajib diisi' }]
    );
  }
  return value.trim();
};

/**
 * Memvalidasi panjang minimal string.
 */
export const requireMinLength = (value, minLength, fieldName) => {
  if (typeof value !== 'string' || value.length < minLength) {
    throw new AppError(
      400,
      `Field '${fieldName}' minimal harus ${minLength} karakter`,
      'VALIDATION_ERROR',
      [{ field: fieldName, message: `Minimal ${minLength} karakter` }]
    );
  }
  return value;
};

/**
 * Memastikan nilai adalah bilangan bulat >= 0 (untuk nominal Rupiah atau stok).
 */
export const requireNonNegativeInt = (value, fieldName) => {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new AppError(
      400,
      `Field '${fieldName}' harus berupa bilangan bulat non-negatif (>= 0)`,
      'VALIDATION_ERROR',
      [{ field: fieldName, message: 'Harus bilangan bulat >= 0' }]
    );
  }
  return num;
};

/**
 * Memastikan nilai adalah bilangan bulat positif (> 0).
 */
export const requirePositiveInt = (value, fieldName) => {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(
      400,
      `Field '${fieldName}' harus berupa bilangan bulat positif (> 0)`,
      'VALIDATION_ERROR',
      [{ field: fieldName, message: 'Harus bilangan bulat > 0' }]
    );
  }
  return num;
};

