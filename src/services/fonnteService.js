import { env } from '../config/env.js';

const FONNTE_SEND_URL = 'https://api.fonnte.com/send';

/**
 * Membersihkan nomor telepon agar sesuai format target Fonnte (hanya digit, dukung awalan 08 / 62).
 */
export const normalizePhoneTarget = (phone) => {
  if (!phone) return '';
  return String(phone).replace(/[^\d]/g, '');
};

/**
 * Mengirim pesan WhatsApp melalui Fonnte API (https://api.fonnte.com/send).
 * Mengembalikan { sent: boolean, deliveryStatus: string, detail: string }.
 */
export const sendWhatsAppMessage = async ({ target, message }) => {
  if (!env.fonnteToken) {
    return {
      sent: false,
      deliveryStatus: 'Simulasi',
      detail: 'FONNTE_TOKEN belum dikonfigurasi',
    };
  }

  const cleanTarget = normalizePhoneTarget(target);
  if (!cleanTarget) {
    return {
      sent: false,
      deliveryStatus: 'Gagal',
      detail: 'Nomor tujuan tidak valid',
    };
  }

  try {
    const body = new URLSearchParams();
    body.append('target', cleanTarget);
    body.append('message', message);
    body.append('countryCode', '62');

    const response = await fetch(FONNTE_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: env.fonnteToken,
      },
      body,
    });

    const data = await response.json().catch(() => null);

    if (response.ok && data && data.status === true) {
      return {
        sent: true,
        deliveryStatus: 'Terkirim',
        detail: data.detail || 'Berhasil dikirim via Fonnte',
      };
    }

    return {
      sent: false,
      deliveryStatus: 'Gagal',
      detail: data?.reason || data?.detail || `HTTP ${response.status}`,
    };
  } catch (error) {
    return {
      sent: false,
      deliveryStatus: 'Gagal',
      detail: error?.message || 'Gagal menghubungi server Fonnte',
    };
  }
};
