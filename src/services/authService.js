import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { generatePrefixedId } from '../utils/idGenerator.js';
import { requireMinLength, requireNonEmptyString } from '../utils/validators.js';
import * as userRepository from '../repositories/userRepository.js';
import * as auditRepository from '../repositories/auditRepository.js';

/**
 * Menghapus field sensitif (password_hash) sebelum mengembalikan data user.
 */
const sanitizeUser = (user) => ({
  id: user.id,
  full_name: user.full_name,
  username: user.username,
  user_role: user.user_role,
  email: user.email,
  phone: user.phone,
  account_status: user.account_status,
  last_login: user.last_login,
});

/**
 * Memproses login pengguna, memverifikasi password bcrypt,
 * memperbarui last_login, mencatat audit_logs, dan menerbitkan JWT.
 */
export const login = async ({ username, password }) => {
  const cleanUsername = requireNonEmptyString(username, 'username');
  const cleanPassword = requireNonEmptyString(password, 'password');

  const user = await userRepository.findByUsername(cleanUsername);
  if (!user) {
    throw new AppError(
      401,
      'Username atau kata sandi tidak valid',
      'INVALID_CREDENTIALS'
    );
  }

  if (user.account_status !== 'Aktif') {
    throw new AppError(
      403,
      'Akun Anda berstatus Nonaktif. Hubungi Pemilik/Admin.',
      'ACCOUNT_INACTIVE'
    );
  }

  const isPasswordMatch = await bcrypt.compare(cleanPassword, user.password_hash);
  if (!isPasswordMatch) {
    throw new AppError(
      401,
      'Username atau kata sandi tidak valid',
      'INVALID_CREDENTIALS'
    );
  }

  await userRepository.updateLastLogin(user.id);
  const updatedUser = await userRepository.findById(user.id);

  await auditRepository.createAuditLog({
    id: generatePrefixedId('AUD'),
    actorId: user.id,
    actorName: user.full_name,
    actorRole: user.user_role,
    actionName: 'Login ke Sistem',
    details: `Pengguna ${user.username} berhasil login ke sistem POS`,
    badgeClass: 'badge-primary',
  });

  const token = jwt.sign(
    {
      sub: user.id,
      username: user.username,
      user_role: user.user_role,
      full_name: user.full_name,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  return {
    token,
    expiresIn: env.jwt.expiresIn,
    user: sanitizeUser(updatedUser || user),
  };
};

/**
 * Mencatat aktivitas logout pengguna ke audit_logs.
 */
export const logout = async (currentUser) => {
  await auditRepository.createAuditLog({
    id: generatePrefixedId('AUD'),
    actorId: currentUser.id,
    actorName: currentUser.full_name,
    actorRole: currentUser.user_role,
    actionName: 'Logout dari Sistem',
    details: `Pengguna ${currentUser.username} keluar dari sistem POS`,
    badgeClass: 'badge-secondary',
  });
};

/**
 * Mengambil profil user yang sedang login.
 */
export const getProfile = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw new AppError(404, 'Pengguna tidak ditemukan', 'USER_NOT_FOUND');
  }
  return sanitizeUser(user);
};

/**
 * Mengubah kata sandi akun sendiri setelah memverifikasi kata sandi saat ini.
 */
export const changePassword = async (userId, { current_password, new_password }) => {
  const currentPwd = requireNonEmptyString(current_password, 'current_password');
  const newPwd = requireNonEmptyString(new_password, 'new_password');
  requireMinLength(newPwd, 6, 'new_password');

  if (currentPwd === newPwd) {
    throw new AppError(
      400,
      'Kata sandi baru tidak boleh sama dengan kata sandi saat ini',
      'VALIDATION_ERROR'
    );
  }

  const user = await userRepository.findByIdWithPassword(userId);
  if (!user) {
    throw new AppError(404, 'Pengguna tidak ditemukan', 'USER_NOT_FOUND');
  }

  const isMatch = await bcrypt.compare(currentPwd, user.password_hash);
  if (!isMatch) {
    throw new AppError(
      401,
      'Kata sandi saat ini tidak sesuai',
      'INVALID_PASSWORD'
    );
  }

  const newHash = await bcrypt.hash(newPwd, 10);
  await userRepository.updatePassword(userId, newHash);

  await auditRepository.createAuditLog({
    id: generatePrefixedId('AUD'),
    actorId: user.id,
    actorName: user.full_name,
    actorRole: user.user_role,
    actionName: 'Ubah Kata Sandi',
    details: `Pengguna ${user.username} memperbarui kata sandi akun`,
    badgeClass: 'badge-info',
  });
};
