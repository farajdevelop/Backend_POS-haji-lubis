import { pool } from '../config/db.js';

/**
 * Mencari pengguna berdasarkan username (termasuk password_hash untuk verifikasi login).
 */
export const findByUsername = async (username) => {
  const [rows] = await pool.execute(
    `SELECT id, full_name, username, password_hash, user_role, email, phone, account_status, last_login
     FROM users
     WHERE username = ?
     LIMIT 1`,
    [username]
  );
  return rows[0] || null;
};

/**
 * Mencari profil pengguna berdasarkan ID tanpa password_hash.
 */
export const findById = async (id) => {
  const [rows] = await pool.execute(
    `SELECT id, full_name, username, user_role, email, phone, account_status, last_login
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
};

/**
 * Mencari pengguna berdasarkan ID beserta password_hash untuk verifikasi ubah kata sandi.
 */
export const findByIdWithPassword = async (id) => {
  const [rows] = await pool.execute(
    `SELECT id, full_name, username, password_hash, user_role, account_status
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
};

/**
 * Memperbarui timestamp last_login pengguna ke waktu saat ini.
 */
export const updateLastLogin = async (id) => {
  await pool.execute(
    'UPDATE users SET last_login = NOW() WHERE id = ?',
    [id]
  );
};

/**
 * Memperbarui password_hash pengguna.
 */
export const updatePassword = async (id, passwordHash, conn = pool) => {
  await conn.execute(
    'UPDATE users SET password_hash = ? WHERE id = ?',
    [passwordHash, id]
  );
};

/**
 * Mengambil seluruh pengguna tanpa field password_hash.
 */
export const findAllUsers = async () => {
  const [rows] = await pool.execute(
    `SELECT id, full_name, username, user_role, email, phone, account_status, last_login, created_at
     FROM users
     ORDER BY id ASC`
  );
  return rows;
};

/**
 * Membuat akun pengguna baru.
 */
export const createUser = async (user, conn = pool) => {
  await conn.execute(
    `INSERT INTO users (
       id, full_name, username, password_hash, user_role, email, phone, account_status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      user.full_name,
      user.username,
      user.password_hash,
      user.user_role,
      user.email,
      user.phone,
      'Aktif',
    ]
  );
};

/**
 * Memperbarui account_status pengguna ('Aktif' / 'Nonaktif').
 */
export const updateUserStatus = async (id, accountStatus, conn = pool) => {
  await conn.execute(
    'UPDATE users SET account_status = ? WHERE id = ?',
    [accountStatus, id]
  );
};

