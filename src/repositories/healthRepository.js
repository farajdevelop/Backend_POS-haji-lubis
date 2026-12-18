import { pool } from '../config/db.js';

/**
 * Memeriksa konektivitas pool MySQL dengan query ringan.
 */
export const checkDatabaseConnection = async () => {
  const [rows] = await pool.execute('SELECT 1 AS ok');
  return rows[0]?.ok === 1;
};

/**
 * Mengambil informasi identitas toko dari tabel store_settings (id = 1).
 */
export const getStoreSettings = async () => {
  const [rows] = await pool.execute(
    'SELECT store_name, store_tagline, address, app_version, is_demo FROM store_settings WHERE id = ? LIMIT 1',
    [1]
  );
  return rows[0] || null;
};
