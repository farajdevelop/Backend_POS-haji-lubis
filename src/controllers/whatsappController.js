import * as whatsappService from '../services/whatsappService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * GET /api/v1/whatsapp/config
 */
export const getConfig = async (_req, res, next) => {
  try {
    const data = await whatsappService.getConfig();
    return sendSuccess(
      res,
      200,
      'Konfigurasi simulasi WhatsApp berhasil dimuat',
      data
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/v1/whatsapp/config
 */
export const updateConfig = async (req, res, next) => {
  try {
    const data = await whatsappService.updateConfig(req.body || {}, req.user);
    return sendSuccess(
      res,
      200,
      'Konfigurasi simulasi WhatsApp berhasil diperbarui',
      data
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/whatsapp/logs
 */
export const listLogs = async (req, res, next) => {
  try {
    const { items, meta } = await whatsappService.listLogs(req.query);
    return sendSuccess(
      res,
      200,
      'Riwayat pesan simulasi WhatsApp berhasil dimuat',
      items,
      meta
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/v1/whatsapp/logs
 */
export const createManualLog = async (req, res, next) => {
  try {
    const data = await whatsappService.createManualLog(req.body || {}, req.user);
    return sendSuccess(
      res,
      201,
      'Pesan simulasi WhatsApp berhasil dicatat',
      data
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/v1/whatsapp/logs
 */
export const clearLogs = async (req, res, next) => {
  try {
    const data = await whatsappService.clearLogs(req.user);
    return sendSuccess(
      res,
      200,
      'Riwayat pesan simulasi WhatsApp berhasil dibersihkan',
      data
    );
  } catch (error) {
    return next(error);
  }
};
