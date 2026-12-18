import { pool } from '../config/db.js';

/**
 * Mengambil seluruh kategori produk urut berdasarkan ID.
 */
export const findAllCategories = async () => {
  const [rows] = await pool.execute(
    'SELECT id, category_name FROM categories ORDER BY id ASC'
  );
  return rows;
};

/**
 * Mencari kategori berdasarkan ID.
 */
export const findCategoryById = async (id, conn = pool) => {
  const [rows] = await conn.execute(
    'SELECT id, category_name FROM categories WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
};
