import { withTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { generatePrefixedId } from '../utils/idGenerator.js';
import { requireNonEmptyString, requirePositiveInt } from '../utils/validators.js';
import * as whatsappRepository from '../repositories/whatsappRepository.js';
import * as auditRepository from '../repositories/auditRepository.js';
import * as fonnteService from './fonnteService.js';

const formatConfig = (row) => ({
  id: Number(row.id),
  active_number: row.active_number,
  owner_name: row.owner_name,
  gateway_status: row.gateway_status,
  notify_owner_on_sale: Boolean(row.notify_owner_on_sale),
  notify_daily_summary: Boolean(row.notify_daily_summary),
  notify_low_stock: Boolean(row.notify_low_stock),
  notify_stock_inbound: Boolean(row.notify_stock_inbound),
  send_customer_receipt: Boolean(row.send_customer_receipt),
  updated_at: row.updated_at,
});

/**
 * Mengambil konfigurasi simulasi WhatsApp.
 */
export const getConfig = async () => {
  const row = await whatsappRepository.getWhatsappConfig();
  if (!row) {
    throw new AppError(
      404,
      'Konfigurasi simulasi WhatsApp tidak ditemukan',
      'WHATSAPP_CONFIG_NOT_FOUND'
    );
  }
  return formatConfig(row);
};

/**
 * Memperbarui konfigurasi simulasi WhatsApp dan mencatat audit log.
 */
export const updateConfig = async (payload, currentUser) => {
  const activeNumber = requireNonEmptyString(payload.active_number, 'active_number');
  const ownerName = requireNonEmptyString(payload.owner_name, 'owner_name');
  const gatewayStatus =
    typeof payload.gateway_status === 'string' && payload.gateway_status.trim()
      ? payload.gateway_status.trim()
      : 'Terhubung (Simulasi Lokal)';

  return withTransaction(async (conn) => {
    await whatsappRepository.updateWhatsappConfig(
      {
        active_number: activeNumber,
        owner_name: ownerName,
        gateway_status: gatewayStatus,
        notify_owner_on_sale: Boolean(payload.notify_owner_on_sale),
        notify_daily_summary: Boolean(payload.notify_daily_summary),
        notify_low_stock: Boolean(payload.notify_low_stock),
        notify_stock_inbound: Boolean(payload.notify_stock_inbound),
        send_customer_receipt: Boolean(payload.send_customer_receipt),
      },
      conn
    );

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Ubah Pengaturan WhatsApp',
        details: `Memperbarui pengaturan simulasi WhatsApp (${activeNumber})`,
        badgeClass: 'badge-info',
      },
      conn
    );

    const updated = await whatsappRepository.getWhatsappConfig(conn);
    return formatConfig(updated);
  });
};

/**
 * Mengambil daftar log simulasi WhatsApp.
 */
export const listLogs = async (query) => {
  const page = query.page === undefined ? 1 : requirePositiveInt(query.page, 'page');
  const rawLimit = query.limit === undefined ? 50 : requirePositiveInt(query.limit, 'limit');
  const limit = Math.min(rawLimit, 100);
  const offset = (page - 1) * limit;

  const { rows, total } = await whatsappRepository.findWhatsappLogs({ limit, offset });
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rows,
    meta: { page, limit, total, totalPages },
  };
};

/**
 * Mengirim pesan WhatsApp via Fonnte API dan mencatat log-nya.
 */
export const createManualLog = async (payload, currentUser) => {
  const msgType = requireNonEmptyString(payload.msg_type, 'msg_type');
  const recipientName = requireNonEmptyString(payload.recipient_name, 'recipient_name');
  const recipientPhone = requireNonEmptyString(payload.recipient_phone, 'recipient_phone');
  const summary = requireNonEmptyString(payload.summary, 'summary');
  const content = requireNonEmptyString(payload.content, 'content');

  const logId = generatePrefixedId('WA-MSG');
  const sendResult = await fonnteService.sendWhatsAppMessage({
    target: recipientPhone,
    message: content,
  });

  return withTransaction(async (conn) => {
    await whatsappRepository.createWhatsappLog(
      {
        id: logId,
        msgType,
        recipientName,
        recipientPhone,
        deliveryStatus: sendResult.deliveryStatus,
        summary,
        content,
      },
      conn
    );

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Kirim Pesan WhatsApp',
        details: `Mengirim pesan (${msgType}) ke ${recipientName} [${sendResult.deliveryStatus}: ${sendResult.detail}]`,
        badgeClass: sendResult.sent ? 'badge-success' : 'badge-warning',
      },
      conn
    );

    return {
      id: logId,
      msg_type: msgType,
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      delivery_status: sendResult.deliveryStatus,
      fonnte_detail: sendResult.detail,
      summary,
      content,
    };
  });
};

/**
 * Menghapus seluruh riwayat pesan simulasi WhatsApp.
 */
export const clearLogs = async (currentUser) => {
  return withTransaction(async (conn) => {
    const deletedCount = await whatsappRepository.clearWhatsappLogs(conn);

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Bersihkan Log WhatsApp',
        details: `Menghapus ${deletedCount} pesan riwayat simulasi WhatsApp`,
        badgeClass: 'badge-warning',
      },
      conn
    );

    return { deleted_count: deletedCount };
  });
};
