import { pool } from '../config/db.js';

const BASE_SELECT = `
  SELECT
    p.id,
    p.code,
    p.barcode,
    p.product_name,
    p.category_id,
    c.category_name,
    p.cost_price,
    p.selling_price,
    p.stock,
    p.min_stock,
    p.unit,
    p.is_active,
    p.created_at,
    p.updated_at
  FROM products p
  INNER JOIN categories c ON p.category_id = c.id
`;

/**
 * Mengambil daftar produk aktif dengan filter pencarian, kategori, stok menipis, dan pagination.
 */
export const findProducts = async ({ q, categoryId, lowStock, limit, offset }) => {
  const conditions = ['p.is_active = ?'];
  const params = [1];

  if (q) {
    const keyword = `%${q}%`;
    conditions.push('(p.product_name LIKE ? OR p.code LIKE ? OR p.barcode LIKE ?)');
    params.push(keyword, keyword, keyword);
  }

  if (categoryId !== null && categoryId !== undefined) {
    conditions.push('p.category_id = ?');
    params.push(categoryId);
  }

  if (lowStock) {
    conditions.push('p.stock <= p.min_stock');
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM products p ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.execute(
    `${BASE_SELECT} ${whereClause} ORDER BY p.product_name ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
};

/**
 * Mencari produk aktif berdasarkan barcode.
 */
export const findProductByBarcode = async (barcode) => {
  const [rows] = await pool.execute(
    `${BASE_SELECT} WHERE p.barcode = ? AND p.is_active = ? LIMIT 1`,
    [barcode, 1]
  );
  return rows[0] || null;
};

/**
 * Mencari produk aktif berdasarkan ID.
 */
export const findProductById = async (id, conn = pool) => {
  const [rows] = await conn.execute(
    `${BASE_SELECT} WHERE p.id = ? AND p.is_active = ? LIMIT 1`,
    [id, 1]
  );
  return rows[0] || null;
};

/**
 * Memeriksa apakah kode atau barcode sudah dipakai produk lain.
 */
export const findDuplicateByCodeOrBarcode = async ({ code, barcode, excludeId = null }, conn = pool) => {
  if (barcode) {
    const sql = excludeId
      ? 'SELECT id, code, barcode FROM products WHERE (code = ? OR barcode = ?) AND id != ? LIMIT 1'
      : 'SELECT id, code, barcode FROM products WHERE (code = ? OR barcode = ?) LIMIT 1';
    const params = excludeId ? [code, barcode, excludeId] : [code, barcode];
    const [rows] = await conn.execute(sql, params);
    return rows[0] || null;
  }

  const sql = excludeId
    ? 'SELECT id, code, barcode FROM products WHERE code = ? AND id != ? LIMIT 1'
    : 'SELECT id, code, barcode FROM products WHERE code = ? LIMIT 1';
  const params = excludeId ? [code, excludeId] : [code];
  const [rows] = await conn.execute(sql, params);
  return rows[0] || null;
};

/**
 * Menyimpan produk baru ke tabel products.
 */
export const createProduct = async (product, conn = pool) => {
  await conn.execute(
    `INSERT INTO products (
       id, code, barcode, product_name, category_id,
       cost_price, selling_price, stock, min_stock, unit, is_active
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      product.id,
      product.code,
      product.barcode,
      product.product_name,
      product.category_id,
      product.cost_price,
      product.selling_price,
      product.stock,
      product.min_stock,
      product.unit,
      1,
    ]
  );
};

/**
 * Memperbarui metadata produk berdasarkan ID.
 */
export const updateProduct = async (id, product, conn = pool) => {
  await conn.execute(
    `UPDATE products
     SET code = ?, barcode = ?, product_name = ?, category_id = ?,
         cost_price = ?, selling_price = ?, min_stock = ?, unit = ?
     WHERE id = ? AND is_active = ?`,
    [
      product.code,
      product.barcode,
      product.product_name,
      product.category_id,
      product.cost_price,
      product.selling_price,
      product.min_stock,
      product.unit,
      id,
      1,
    ]
  );
};

/**
 * Memeriksa apakah produk pernah direferensikan oleh transaction_items atau stock_mutations.
 */
export const hasProductReferences = async (id, conn = pool) => {
  const [trxRows] = await conn.execute(
    'SELECT 1 AS used FROM transaction_items WHERE product_id = ? LIMIT 1',
    [id]
  );
  if (trxRows.length > 0) {
    return true;
  }

  const [mutRows] = await conn.execute(
    'SELECT 1 AS used FROM stock_mutations WHERE product_id = ? LIMIT 1',
    [id]
  );
  return mutRows.length > 0;
};

/**
 * Menghapus permanen produk yang belum pernah memiliki riwayat transaksi/mutasi.
 */
export const hardDeleteProduct = async (id, conn = pool) => {
  await conn.execute('DELETE FROM products WHERE id = ?', [id]);
};

/**
 * Menonaktifkan produk (soft delete) yang sudah memiliki riwayat transaksi/mutasi.
 */
export const softDeleteProduct = async (id, conn = pool) => {
  await conn.execute(
    'UPDATE products SET is_active = ? WHERE id = ?',
    [0, id]
  );
};

/**
 * Mengunci baris produk (FOR UPDATE) di dalam transaksi SQL untuk mencegah race condition stok.
 */
export const findProductByIdForUpdate = async (id, conn, { activeOnly = true } = {}) => {
  const sql = activeOnly
    ? `SELECT id, code, product_name, cost_price, selling_price, stock, min_stock, unit, is_active
       FROM products
       WHERE id = ? AND is_active = ?
       LIMIT 1
       FOR UPDATE`
    : `SELECT id, code, product_name, cost_price, selling_price, stock, min_stock, unit, is_active
       FROM products
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`;
  const params = activeOnly ? [id, 1] : [id];
  const [rows] = await conn.execute(sql, params);
  return rows[0] || null;
};

/**
 * Memperbarui jumlah stok produk secara langsung di dalam transaksi SQL.
 */
export const updateProductStock = async (id, newStock, conn) => {
  await conn.execute(
    'UPDATE products SET stock = ? WHERE id = ?',
    [newStock, id]
  );
};

