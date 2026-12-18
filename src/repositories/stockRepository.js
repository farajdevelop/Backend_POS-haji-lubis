import { pool } from '../config/db.js';

/**
 * Mencatat mutasi stok baru ke tabel stock_mutations.
 * Mendukung koneksi transaksi (conn) untuk atomisitas SQL.
 */
export const createStockMutation = async (
  { id, productId, productName, mutationType, qtyDelta, finalStock, actorName, notes = null },
  conn = pool
) => {
  await conn.execute(
    `INSERT INTO stock_mutations (
       id, mutation_time, product_id, product_name, mutation_type,
       qty_delta, final_stock, actor_name, notes
     ) VALUES (?, NOW(), ?, ?, ?, ?, ?, ?, ?)`,
    [id, productId, productName, mutationType, qtyDelta, finalStock, actorName, notes]
  );
};

/**
 * Mengambil riwayat mutasi stok dengan filter product_id, mutation_type, dan pagination.
 */
export const findStockMutations = async ({ productId, mutationType, limit, offset }) => {
  const conditions = [];
  const params = [];

  if (productId) {
    conditions.push('product_id = ?');
    params.push(productId);
  }

  if (mutationType) {
    conditions.push('mutation_type = ?');
    params.push(mutationType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM stock_mutations ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.execute(
    `SELECT id, mutation_time, product_id, product_name, mutation_type,
            qty_delta, final_stock, actor_name, notes
     FROM stock_mutations
     ${whereClause}
     ORDER BY mutation_time DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
};

