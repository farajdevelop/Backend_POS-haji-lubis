import { AppError } from '../utils/AppError.js';
import * as dashboardRepository from '../repositories/dashboardRepository.js';

const ALLOWED_CHART_PERIODS = new Set(['7_DAYS', '4_WEEKS']);

const toIntRupiah = (value) => Math.round(Number(value || 0));

/**
 * Mengambil ringkasan metrik dashboard hari ini, stok menipis, dan 5 transaksi terbaru.
 * Field estimasi laba kotor disembunyikan (null) untuk peran Kasir.
 */
export const getSummary = async (currentUser) => {
  const [salesSummary, grossProfitRaw, lowStockRows, recentTrxRows] =
    await Promise.all([
      dashboardRepository.getTodaySalesSummary(),
      dashboardRepository.getTodayGrossProfit(),
      dashboardRepository.getLowStockProducts(),
      dashboardRepository.getRecentTransactions(5),
    ]);

  const isKasir = currentUser.user_role === 'Kasir';

  return {
    today_sales: toIntRupiah(salesSummary.today_sales),
    today_transactions: toIntRupiah(salesSummary.today_transactions),
    today_estimated_gross_profit: isKasir ? null : toIntRupiah(grossProfitRaw),
    low_stock_count: lowStockRows.length,
    low_stock_products: lowStockRows.map((item) => ({
      id: item.id,
      code: item.code,
      product_name: item.product_name,
      stock: toIntRupiah(item.stock),
      min_stock: toIntRupiah(item.min_stock),
      unit: item.unit,
    })),
    recent_transactions: recentTrxRows.map((trx) => ({
      id: trx.id,
      trx_time: trx.trx_time,
      customer_name: trx.customer_name,
      total_amount: toIntRupiah(trx.total_amount),
      trx_status: trx.trx_status,
    })),
  };
};

/**
 * Mengambil data grafik penjualan & estimasi laba berdasarkan periode (7_DAYS / 4_WEEKS).
 */
export const getCharts = async (currentUser, period = '7_DAYS') => {
  const normalizedPeriod = String(period || '7_DAYS').toUpperCase();

  if (!ALLOWED_CHART_PERIODS.has(normalizedPeriod)) {
    throw new AppError(
      400,
      "Parameter 'period' harus bernilai '7_DAYS' atau '4_WEEKS'",
      'VALIDATION_ERROR',
      [{ field: 'period', message: 'Gunakan 7_DAYS atau 4_WEEKS' }]
    );
  }

  const rows = await dashboardRepository.getSalesPeriodSnapshots(normalizedPeriod);
  const isKasir = currentUser.user_role === 'Kasir';

  return {
    period: normalizedPeriod,
    series: rows.map((row) => ({
      sort_order: toIntRupiah(row.sort_order),
      period_label: row.period_label,
      sales_amount: toIntRupiah(row.sales_amount),
      profit_amount: isKasir ? null : toIntRupiah(row.profit_amount),
      trx_count: toIntRupiah(row.trx_count),
    })),
  };
};
