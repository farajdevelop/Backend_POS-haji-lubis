import { getHealthStatus } from '../services/healthService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Controller untuk GET /api/v1/health.
 */
export const getHealth = async (_req, res, next) => {
  try {
    const data = await getHealthStatus();
    return sendSuccess(
      res,
      200,
      'Server POS Warung Klontong Haji Lubis berjalan normal',
      data
    );
  } catch (error) {
    return next(error);
  }
};
