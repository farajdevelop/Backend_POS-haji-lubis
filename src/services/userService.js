import bcrypt from 'bcryptjs';
import { withTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { generatePrefixedId, generateShortId } from '../utils/idGenerator.js';
import {
  requireMinLength,
  requireNonEmptyString,
  requirePositiveInt,
} from '../utils/validators.js';
import * as userRepository from '../repositories/userRepository.js';
import * as auditRepository from '../repositories/auditRepository.js';

const ALLOWED_ROLES = new Set(['Pemilik/Admin', 'Kasir']);
const ALLOWED_STATUSES = new Set(['Aktif', 'Nonaktif']);

const sanitizeUser = (user) => ({
  id: user.id,
  full_name: user.full_name,
  username: user.username,
  user_role: user.user_role,
  email: user.email,
  phone: user.phone,
  account_status: user.account_status,
  last_login: user.last_login,
  created_at: user.created_at,
});

/**
 * Mengambil seluruh daftar pengguna tanpa password_hash.
 */
export const listUsers = async () => {
  const rows = await userRepository.findAllUsers();
  return rows.map(sanitizeUser);
};

/**
 * Membuat akun pengguna baru (khusus Pemilik/Admin).
 */
export const createUser = async (payload, currentUser) => {
  const fullName = requireNonEmptyString(payload.full_name, 'full_name');
  const username = requireNonEmptyString(payload.username, 'username');
  const password = requireNonEmptyString(payload.password, 'password');
  requireMinLength(password, 6, 'password');

  const userRole = requireNonEmptyString(payload.user_role, 'user_role');
  if (!ALLOWED_ROLES.has(userRole)) {
    throw new AppError(
      400,
      "Field 'user_role' harus bernilai 'Pemilik/Admin' atau 'Kasir'",
      'VALIDATION_ERROR'
    );
  }

  const email =
    typeof payload.email === 'string' && payload.email.trim()
      ? payload.email.trim()
      : null;
  const phone =
    typeof payload.phone === 'string' && payload.phone.trim()
      ? payload.phone.trim()
      : null;

  const existing = await userRepository.findByUsername(username);
  if (existing) {
    throw new AppError(
      409,
      `Username '${username}' sudah terdaftar`,
      'DUPLICATE_USERNAME'
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const newUserId = generateShortId('USR');

  return withTransaction(async (conn) => {
    await userRepository.createUser(
      {
        id: newUserId,
        full_name: fullName,
        username,
        password_hash: passwordHash,
        user_role: userRole,
        email,
        phone,
      },
      conn
    );

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Tambah Pengguna',
        details: `Membuat akun ${username} (${userRole})`,
        badgeClass: 'badge-success',
      },
      conn
    );

    return sanitizeUser({
      id: newUserId,
      full_name: fullName,
      username,
      user_role: userRole,
      email,
      phone,
      account_status: 'Aktif',
      last_login: null,
      created_at: new Date(),
    });
  });
};

/**
 * Mengubah status akun pengguna ('Aktif' / 'Nonaktif').
 */
export const updateUserStatus = async (id, payload, currentUser) => {
  const cleanId = requireNonEmptyString(id, 'id');
  const accountStatus = requireNonEmptyString(payload.account_status, 'account_status');

  if (!ALLOWED_STATUSES.has(accountStatus)) {
    throw new AppError(
      400,
      "Field 'account_status' harus bernilai 'Aktif' atau 'Nonaktif'",
      'VALIDATION_ERROR'
    );
  }

  if (cleanId === currentUser.id && accountStatus === 'Nonaktif') {
    throw new AppError(
      422,
      'Anda tidak dapat menonaktifkan akun Anda sendiri',
      'CANNOT_DEACTIVATE_SELF'
    );
  }

  const targetUser = await userRepository.findById(cleanId);
  if (!targetUser) {
    throw new AppError(
      404,
      `Pengguna dengan ID '${cleanId}' tidak ditemukan`,
      'USER_NOT_FOUND'
    );
  }

  return withTransaction(async (conn) => {
    await userRepository.updateUserStatus(cleanId, accountStatus, conn);

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Ubah Status Pengguna',
        details: `Mengubah status akun ${targetUser.username} menjadi ${accountStatus}`,
        badgeClass: accountStatus === 'Aktif' ? 'badge-success' : 'badge-warning',
      },
      conn
    );

    return {
      id: cleanId,
      username: targetUser.username,
      account_status: accountStatus,
    };
  });
};

/**
 * Mengubah kata sandi pengguna lain (khusus Pemilik/Admin).
 */
export const resetUserPassword = async (id, payload, currentUser) => {
  const cleanId = requireNonEmptyString(id, 'id');
  const newPassword = requireNonEmptyString(payload.new_password, 'new_password');
  requireMinLength(newPassword, 6, 'new_password');

  const targetUser = await userRepository.findById(cleanId);
  if (!targetUser) {
    throw new AppError(
      404,
      `Pengguna dengan ID '${cleanId}' tidak ditemukan`,
      'USER_NOT_FOUND'
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  return withTransaction(async (conn) => {
    await userRepository.updatePassword(cleanId, passwordHash, conn);

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Reset Kata Sandi Pengguna',
        details: `Admin memperbarui kata sandi akun ${targetUser.username}`,
        badgeClass: 'badge-info',
      },
      conn
    );

    return {
      id: cleanId,
      username: targetUser.username,
    };
  });
};

/**
 * Mengambil daftar riwayat aktivitas dari audit_logs.
 */
export const listAuditLogs = async (query) => {
  const rawLimit = query.limit === undefined ? 50 : requirePositiveInt(query.limit, 'limit');
  const limit = Math.min(rawLimit, 200);
  return auditRepository.findAuditLogs(limit);
};
