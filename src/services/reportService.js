import { AppError } from '../utils/AppError.js';
import * as reportRepository from '../repositories/reportRepository.js';

const toInt = (val) => Math.round(Number(val || 0));

const escapeCsvCell = (value) => {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Mengambil ringkasan laporan penjualan (hanya transaksi 'Selesai').
 */
export const getSalesReport = async (query) => {
  const startDate =
    typeof query.start_date === 'string' && query.start_date.trim()
      ? query.start_date.trim()
      : null;
  const endDate =
    typeof query.end_date === 'string' && query.end_date.trim()
      ? query.end_date.trim()
      : null;

  const raw = await reportRepository.getSalesAggregation({ startDate, endDate });

  const totalOmzet = toInt(raw.total_omzet);
  const totalCost = toInt(raw.total_cost);
  const estimatedGrossProfit = totalOmzet - totalCost;
  const totalTransactions = toInt(raw.total_transactions);

  return {
    start_date: startDate,
    end_date: endDate,
    total_omzet: totalOmzet,
    total_cost: totalCost,
    estimated_gross_profit: estimatedGrossProfit,
    total_transactions: totalTransactions,
    transactions: raw.transactions.map((trx) => ({
      id: trx.id,
      trx_time: trx.trx_time,
      customer_name: trx.customer_name,
      cashier_name: trx.cashier_name,
      total_amount: toInt(trx.total_amount),
      payment_method: trx.payment_method,
      trx_status: trx.trx_status,
    })),
  };
};

/**
 * Mengekspor laporan penjualan dalam format CSV (siap dibuka di Excel) atau JSON.
 */
export const exportSalesReport = async (query) => {
  const format = String(query.format || 'csv').toLowerCase().trim();
  if (format !== 'csv' && format !== 'json') {
    throw new AppError(
      400,
      "Parameter 'format' harus bernilai 'csv' atau 'json'",
      'VALIDATION_ERROR'
    );
  }

  const report = await getSalesReport(query);
  if (format === 'json') {
    return { format: 'json', report };
  }

  const headers = [
    'ID Transaksi',
    'Waktu Transaksi',
    'Pelanggan',
    'Kasir',
    'Metode Pembayaran',
    'Total (Rp)',
    'Status',
  ];

  const rows = report.transactions.map((trx) => [
    escapeCsvCell(trx.id),
    escapeCsvCell(
      trx.trx_time instanceof Date
        ? trx.trx_time.toISOString()
        : String(trx.trx_time)
    ),
    escapeCsvCell(trx.customer_name),
    escapeCsvCell(trx.cashier_name),
    escapeCsvCell(trx.payment_method),
    escapeCsvCell(trx.total_amount),
    escapeCsvCell(trx.trx_status),
  ]);

  const csvLines = [headers.join(','), ...rows.map((r) => r.join(','))];
  const csvContent = `\uFEFF${csvLines.join('\r\n')}`;

  return { format: 'csv', csvContent };
};
