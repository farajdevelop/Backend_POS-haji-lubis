import { pool } from '../config/db.js';

/**
 * Mengambil daftar transaksi dengan filter status, rentang tanggal, kata kunci, dan pagination.
 */
export const findTransactions = async ({ status, startDate, endDate, q, limit, offset }) => {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('trx_status = ?');
    params.push(status);
  }

  if (startDate) {
    conditions.push('DATE(trx_time) >= ?');
    params.push(startDate);
  }

  if (endDate) {
    conditions.push('DATE(trx_time) <= ?');
    params.push(endDate);
  }

  if (q) {
    const keyword = `%${q}%`;
    conditions.push('(id LIKE ? OR customer_name LIKE ? OR cashier_name LIKE ?)');
    params.push(keyword, keyword, keyword);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM transactions ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.execute(
    `SELECT id, trx_time, customer_name, cashier_id, cashier_name,
            total_amount, cash_paid, change_amount, payment_method,
            trx_status, canceled_at, canceled_by, cancel_reason
     FROM transactions
     ${whereClause}
     ORDER BY trx_time DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total };
};

/**
 * Mengambil seluruh item milik sekumpulan ID transaksi.
 */
export const findItemsByTransactionIds = async (transactionIds, conn = pool) => {
  if (!transactionIds || transactionIds.length === 0) {
    return [];
  }

  const placeholders = transactionIds.map(() => '?').join(', ');
  const [rows] = await conn.execute(
    `SELECT id, transaction_id, product_id, product_name, qty,
            cost_price, selling_price, subtotal, unit
     FROM transaction_items
     WHERE transaction_id IN (${placeholders})
     ORDER BY id ASC`,
    transactionIds
  );
  return rows;
};

/**
 * Mengambil 1 transaksi berdasarkan ID.
 */
export const findTransactionById = async (id, conn = pool) => {
  const [rows] = await conn.execute(
    `SELECT id, trx_time, customer_name, cashier_id, cashier_name,
            total_amount, cash_paid, change_amount, payment_method,
            trx_status, canceled_at, canceled_by, cancel_reason
     FROM transactions
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
};

/**
 * Mengunci baris transaksi (FOR UPDATE) di dalam transaksi SQL.
 */
export const findTransactionByIdForUpdate = async (id, conn) => {
  const [rows] = await conn.execute(
    `SELECT id, trx_time, customer_name, cashier_id, cashier_name,
            total_amount, cash_paid, change_amount, payment_method,
            trx_status, canceled_at, canceled_by, cancel_reason
     FROM transactions
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
};

/**
 * Menyimpan header transaksi POS baru.
 */
export const createTransaction = async (trx, conn) => {
  await conn.execute(
    `INSERT INTO transactions (
       id, trx_time, customer_name, cashier_id, cashier_name,
       total_amount, cash_paid, change_amount, payment_method, trx_status
     ) VALUES (?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      trx.id,
      trx.customer_name,
      trx.cashier_id,
      trx.cashier_name,
      trx.total_amount,
      trx.cash_paid,
      trx.change_amount,
      trx.payment_method,
      'Selesai',
    ]
  );
};

/**
 * Menyimpan 1 baris detail item transaksi POS.
 */
export const createTransactionItem = async (item, conn) => {
  await conn.execute(
    `INSERT INTO transaction_items (
       transaction_id, product_id, product_name, qty,
       cost_price, selling_price, subtotal, unit
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.transaction_id,
      item.product_id,
      item.product_name,
      item.qty,
      item.cost_price,
      item.selling_price,
      item.subtotal,
      item.unit,
    ]
  );
};

/**
 * Memperbarui status transaksi menjadi 'Dibatalkan'.
 */
export const markTransactionCanceled = async (id, { canceledBy, cancelReason }, conn) => {
  await conn.execute(
    `UPDATE transactions
     SET trx_status = ?, canceled_at = NOW(), canceled_by = ?, cancel_reason = ?
     WHERE id = ?`,
    ['Dibatalkan', canceledBy, cancelReason, id]
  );
};
