import { pool } from '../config/db.js';

/**
 * Mengambil agregasi omzet, total modal, dan jumlah transaksi berstatus 'Selesai'
 * dalam rentang tanggal opsional.
 */
export const getSalesAggregation = async ({ startDate, endDate }) => {
  const conditions = ['t.trx_status = ?'];
  const params = ['Selesai'];

  if (startDate) {
    conditions.push('DATE(t.trx_time) >= ?');
    params.push(startDate);
  }

  if (endDate) {
    conditions.push('DATE(t.trx_time) <= ?');
    params.push(endDate);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [trxAggRows] = await pool.execute(
    `SELECT
       COALESCE(SUM(t.total_amount), 0) AS total_omzet,
       COUNT(*) AS total_transactions
     FROM transactions t
     ${whereClause}`,
    params
  );

  const [costAggRows] = await pool.execute(
    `SELECT
       COALESCE(SUM(ti.cost_price * ti.qty), 0) AS total_cost
     FROM transaction_items ti
     INNER JOIN transactions t ON ti.transaction_id = t.id
     ${whereClause}`,
    params
  );

  const [trxRows] = await pool.execute(
    `SELECT t.id, t.trx_time, t.customer_name, t.cashier_name,
            t.total_amount, t.payment_method, t.trx_status
     FROM transactions t
     ${whereClause}
     ORDER BY t.trx_time DESC`,
    params
  );

  return {
    total_omzet: trxAggRows[0]?.total_omzet ?? 0,
    total_transactions: trxAggRows[0]?.total_transactions ?? 0,
    total_cost: costAggRows[0]?.total_cost ?? 0,
    transactions: trxRows,
  };
};
