import { pool } from '../config/db.js';

/**
 * Mengambil konfigurasi simulasi WhatsApp (id = 1).
 */
export const getWhatsappConfig = async (conn = pool) => {
  const [rows] = await conn.execute(
    `SELECT id, active_number, owner_name, gateway_status,
            notify_owner_on_sale, notify_daily_summary, notify_low_stock,
            notify_stock_inbound, send_customer_receipt, updated_at
     FROM whatsapp_configs
     WHERE id = ?
     LIMIT 1`,
    [1]
  );
  return rows[0] || null;
};

/**
 * Menyimpan log pesan simulasi WhatsApp ke tabel whatsapp_logs.
 */
export const createWhatsappLog = async (
  { id, msgType, recipientName, recipientPhone, deliveryStatus = 'Terkirim', summary, content },
  conn = pool
) => {
  await conn.execute(
    `INSERT INTO whatsapp_logs (
       id, sent_time, msg_type, recipient_name, recipient_phone,
       delivery_status, summary, content
     ) VALUES (?, NOW(), ?, ?, ?, ?, ?, ?)`,
    [id, msgType, recipientName, recipientPhone, deliveryStatus, summary, content]
  );
};

/**
 * Memperbarui konfigurasi simulasi WhatsApp (id = 1).
 */
export const updateWhatsappConfig = async (config, conn = pool) => {
  await conn.execute(
    `UPDATE whatsapp_configs
     SET active_number = ?,
         owner_name = ?,
         gateway_status = ?,
         notify_owner_on_sale = ?,
         notify_daily_summary = ?,
         notify_low_stock = ?,
         notify_stock_inbound = ?,
         send_customer_receipt = ?
     WHERE id = ?`,
    [
      config.active_number,
      config.owner_name,
      config.gateway_status,
      config.notify_owner_on_sale ? 1 : 0,
      config.notify_daily_summary ? 1 : 0,
      config.notify_low_stock ? 1 : 0,
      config.notify_stock_inbound ? 1 : 0,
      config.send_customer_receipt ? 1 : 0,
      1,
    ]
  );
};

/**
 * Mengambil daftar riwayat pesan simulasi WhatsApp dengan pagination.
 */
export const findWhatsappLogs = async ({ limit, offset }) => {
  const [countRows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM whatsapp_logs'
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.execute(
    `SELECT id, sent_time, msg_type, recipient_name, recipient_phone,
            delivery_status, summary, content
     FROM whatsapp_logs
     ORDER BY sent_time DESC, id DESC
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );

  return { rows, total };
};

/**
 * Menghapus seluruh riwayat pesan simulasi WhatsApp.
 */
export const clearWhatsappLogs = async (conn = pool) => {
  const [result] = await conn.execute('DELETE FROM whatsapp_logs');
  return result.affectedRows || 0;
};

/**
 * Memperbarui status pengiriman pesan pada whatsapp_logs.
 */
export const updateWhatsappLogStatus = async (id, deliveryStatus, conn = pool) => {
  await conn.execute(
    'UPDATE whatsapp_logs SET delivery_status = ? WHERE id = ?',
    [deliveryStatus, id]
  );
};

