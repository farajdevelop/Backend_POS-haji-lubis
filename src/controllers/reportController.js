import * as reportService from '../services/reportService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * GET /api/v1/reports/sales
 */
export const getSalesReport = async (req, res, next) => {
  try {
    const data = await reportService.getSalesReport(req.query);
    return sendSuccess(res, 200, 'Laporan penjualan berhasil dimuat', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/reports/export
 */
export const exportSalesReport = async (req, res, next) => {
  try {
    const result = await reportService.exportSalesReport(req.query);

    if (result.format === 'json') {
      return sendSuccess(
        res,
        200,
        'Export laporan penjualan berhasil dibuat',
        result.report
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="laporan-penjualan.csv"'
    );
    return res.status(200).send(result.csvContent);
  } catch (error) {
    return next(error);
  }
};
