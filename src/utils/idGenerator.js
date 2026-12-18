import crypto from 'node:crypto';

/**
 * Menghasilkan ID unik dengan prefix dan timestamp ringkas + random hex.
 * Contoh: AUD-20261016-A1B2C3
 */
export const generatePrefixedId = (prefix) => {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
};

/**
 * Menghasilkan ID ringkas berprefix (<= 20 karakter) untuk kolom VARCHAR(20) seperti products.id.
 * Contoh: PRD-A1B2C3D4
 */
export const generateShortId = (prefix) => {
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${randomPart}`;
};

