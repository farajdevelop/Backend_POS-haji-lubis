import * as dashboardService from '../services/dashboardService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * GET /api/v1/dashboard/summary
 */
export const getSummary = async (req, res, next) => {
  try {
    const data = await dashboardService.getSummary(req.user);
    return sendSuccess(
      res,
      200,
      'Ringkasan dashboard berhasil dimuat',
      data
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/dashboard/charts?period=7_DAYS|4_WEEKS
 */
export const getCharts = async (req, res, next) => {
  try {
    const data = await dashboardService.getCharts(req.user, req.query.period);
    return sendSuccess(
      res,
      200,
      'Data grafik dashboard berhasil dimuat',
      data
    );
  } catch (error) {
    return next(error);
  }
};
