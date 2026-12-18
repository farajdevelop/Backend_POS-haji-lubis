import { pool } from '../config/db.js';

/**
 * Mengambil agregasi penjualan & jumlah transaksi hari ini (hanya status 'Selesai').
 */
export const getTodaySalesSummary = async () => {
  const [rows] = await pool.execute(
    `SELECT
       COALESCE(SUM(total_amount), 0) AS today_sales,
       COUNT(*) AS today_transactions
     FROM transactions
     WHERE trx_status = ?
       AND DATE(trx_time) = CURDATE()`,
    ['Selesai']
  );
  return rows[0] || { today_sales: 0, today_transactions: 0 };
};

/**
 * Mengambil estimasi laba kotor hari ini dari rincian item transaksi berstatus 'Selesai'.
 */
export const getTodayGrossProfit = async () => {
  const [rows] = await pool.execute(
    `SELECT
       COALESCE(SUM((ti.selling_price - ti.cost_price) * ti.qty), 0) AS today_estimated_gross_profit
     FROM transaction_items ti
     INNER JOIN transactions t ON ti.transaction_id = t.id
     WHERE t.trx_status = ?
       AND DATE(t.trx_time) = CURDATE()`,
    ['Selesai']
  );
  return rows[0]?.today_estimated_gross_profit ?? 0;
};

/**
 * Mengambil daftar produk aktif dengan stok menipis (stock <= min_stock).
 */
export const getLowStockProducts = async () => {
  const [rows] = await pool.execute(
    `SELECT id, code, product_name, stock, min_stock, unit
     FROM products
     WHERE is_active = ? AND stock <= min_stock
     ORDER BY stock ASC, id ASC`,
    [1]
  );
  return rows;
};

/**
 * Mengambil 5 transaksi terbaru untuk ringkasan dashboard.
 */
export const getRecentTransactions = async (limit = 5) => {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 5;
  const [rows] = await pool.execute(
    `SELECT id, trx_time, customer_name, total_amount, trx_status
     FROM transactions
     ORDER BY trx_time DESC
     LIMIT ?`,
    [safeLimit]
  );
  return rows;
};

/**
 * Mengambil data grafik penjualan & estimasi laba dari sales_period_snapshots.
 */
export const getSalesPeriodSnapshots = async (periodType) => {
  const [rows] = await pool.execute(
    `SELECT period_type, sort_order, period_label, sales_amount, profit_amount, trx_count
     FROM sales_period_snapshots
     WHERE period_type = ?
     ORDER BY sort_order ASC`,
    [periodType]
  );
  return rows;
};
