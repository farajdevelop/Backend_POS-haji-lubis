import { pool } from '../config/db.js';

/**
 * Mencatat aktivitas pengguna ke tabel audit_logs.
 * Mendukung koneksi transaksi (conn) atau pool default.
 */
export const createAuditLog = async (
  { id, actorId, actorName, actorRole, actionName, details, badgeClass = 'badge-primary' },
  conn = pool
) => {
  await conn.execute(
    `INSERT INTO audit_logs (id, log_time, actor_id, actor_name, actor_role, action_name, details, badge_class)
     VALUES (?, NOW(), ?, ?, ?, ?, ?, ?)`,
    [id, actorId, actorName, actorRole, actionName, details, badgeClass]
  );
};

/**
 * Mengambil riwayat aktivitas sistem dari audit_logs.
 */
export const findAuditLogs = async (limit = 50) => {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;
  const [rows] = await pool.execute(
    `SELECT id, log_time, actor_id, actor_name, actor_role, action_name, details, badge_class
     FROM audit_logs
     ORDER BY log_time DESC, id DESC
     LIMIT ?`,
    [safeLimit]
  );
  return rows;
};

