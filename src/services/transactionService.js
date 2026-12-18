import { withTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { generatePrefixedId } from '../utils/idGenerator.js';
import {
  requireNonEmptyString,
  requireNonNegativeInt,
  requirePositiveInt,
} from '../utils/validators.js';
import * as transactionRepository from '../repositories/transactionRepository.js';
import * as productRepository from '../repositories/productRepository.js';
import * as stockRepository from '../repositories/stockRepository.js';
import * as auditRepository from '../repositories/auditRepository.js';
import * as whatsappRepository from '../repositories/whatsappRepository.js';
import * as fonnteService from './fonnteService.js';

const ALLOWED_TRX_STATUS = new Set(['Selesai', 'Dibatalkan']);
const toInt = (val) => Math.round(Number(val || 0));

const formatActorLabel = (user) => {
  const roleLabel = user.user_role === 'Pemilik/Admin' ? 'Pemilik' : 'Kasir';
  return `${user.full_name} (${roleLabel})`;
};

const formatTransactionItem = (item) => ({
  product_id: item.product_id,
  product_name: item.product_name,
  qty: toInt(item.qty),
  cost_price: toInt(item.cost_price),
  selling_price: toInt(item.selling_price),
  subtotal: toInt(item.subtotal),
  unit: item.unit,
});

const formatTransaction = (trx, items = []) => ({
  id: trx.id,
  trx_time: trx.trx_time,
  customer_name: trx.customer_name,
  cashier_id: trx.cashier_id,
  cashier_name: trx.cashier_name,
  total_amount: toInt(trx.total_amount),
  cash_paid: toInt(trx.cash_paid),
  change_amount: toInt(trx.change_amount),
  payment_method: trx.payment_method,
  trx_status: trx.trx_status,
  canceled_at: trx.canceled_at,
  canceled_by: trx.canceled_by,
  cancel_reason: trx.cancel_reason,
  items: items.map(formatTransactionItem),
});

/**
 * Mengambil riwayat transaksi POS beserta rincian itemnya.
 */
export const listTransactions = async (query) => {
  const status = typeof query.status === 'string' ? query.status.trim() : '';
  if (status && !ALLOWED_TRX_STATUS.has(status)) {
    throw new AppError(
      400,
      "Parameter 'status' harus bernilai 'Selesai' atau 'Dibatalkan'",
      'VALIDATION_ERROR'
    );
  }

  const startDate =
    typeof query.start_date === 'string' && query.start_date.trim()
      ? query.start_date.trim()
      : null;
  const endDate =
    typeof query.end_date === 'string' && query.end_date.trim()
      ? query.end_date.trim()
      : null;
  const q = typeof query.q === 'string' ? query.q.trim() : '';

  const page = query.page === undefined ? 1 : requirePositiveInt(query.page, 'page');
  const rawLimit = query.limit === undefined ? 20 : requirePositiveInt(query.limit, 'limit');
  const limit = Math.min(rawLimit, 100);
  const offset = (page - 1) * limit;

  const { rows, total } = await transactionRepository.findTransactions({
    status: status || null,
    startDate,
    endDate,
    q,
    limit,
    offset,
  });

  const trxIds = rows.map((r) => r.id);
  const allItems = await transactionRepository.findItemsByTransactionIds(trxIds);

  const itemsByTrxId = new Map();
  for (const item of allItems) {
    if (!itemsByTrxId.has(item.transaction_id)) {
      itemsByTrxId.set(item.transaction_id, []);
    }
    itemsByTrxId.get(item.transaction_id).push(item);
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rows.map((trx) => formatTransaction(trx, itemsByTrxId.get(trx.id) || [])),
    meta: { page, limit, total, totalPages },
  };
};

/**
 * Mengambil detail 1 transaksi lengkap dengan items[] untuk cetak struk.
 */
export const getTransactionById = async (id) => {
  const cleanId = requireNonEmptyString(id, 'id');
  const trx = await transactionRepository.findTransactionById(cleanId);
  if (!trx) {
    throw new AppError(
      404,
      `Transaksi '${cleanId}' tidak ditemukan`,
      'TRANSACTION_NOT_FOUND'
    );
  }

  const items = await transactionRepository.findItemsByTransactionIds([cleanId]);
  return formatTransaction(trx, items);
};

/**
 * Memproses checkout kasir secara atomik (ACID) dengan SELECT ... FOR UPDATE.
 */
export const checkout = async (payload, currentUser) => {
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new AppError(
      422,
      'Keranjang belanja tidak boleh kosong',
      'EMPTY_CART'
    );
  }

  const cashPaid = requireNonNegativeInt(payload.cash_paid, 'cash_paid');
  const customerName =
    typeof payload.customer_name === 'string' && payload.customer_name.trim()
      ? payload.customer_name.trim()
      : 'Pelanggan Umum';
  const paymentMethod =
    typeof payload.payment_method === 'string' && payload.payment_method.trim()
      ? payload.payment_method.trim()
      : 'Tunai';

  // Gabungkan item dengan product_id sama dan urutkan ID untuk mencegah deadlock
  const mergedMap = new Map();
  for (const rawItem of payload.items) {
    const productId = requireNonEmptyString(rawItem?.product_id, 'items[].product_id');
    const qty = requirePositiveInt(rawItem?.qty, 'items[].qty');
    mergedMap.set(productId, (mergedMap.get(productId) || 0) + qty);
  }

  const requestedItems = Array.from(mergedMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([product_id, qty]) => ({ product_id, qty }));

  const pendingWaMessages = [];

  const resultTrx = await withTransaction(async (conn) => {
    const lockedItems = [];
    let totalAmount = 0;

    for (const reqItem of requestedItems) {
      const product = await productRepository.findProductByIdForUpdate(
        reqItem.product_id,
        conn,
        { activeOnly: true }
      );
      if (!product) {
        throw new AppError(
          404,
          `Produk '${reqItem.product_id}' tidak ditemukan atau nonaktif`,
          'PRODUCT_NOT_FOUND'
        );
      }

      const currentStock = toInt(product.stock);
      if (currentStock < reqItem.qty) {
        throw new AppError(
          422,
          `Stok produk '${product.product_name}' tidak mencukupi (tersisa ${currentStock}, diminta ${reqItem.qty})`,
          'INSUFFICIENT_STOCK'
        );
      }

      const sellingPrice = toInt(product.selling_price);
      const costPrice = toInt(product.cost_price);
      const subtotal = sellingPrice * reqItem.qty;
      totalAmount += subtotal;

      lockedItems.push({
        product,
        qty: reqItem.qty,
        costPrice,
        sellingPrice,
        subtotal,
        newStock: currentStock - reqItem.qty,
      });
    }

    if (cashPaid < totalAmount) {
      throw new AppError(
        422,
        `Uang bayar (Rp ${cashPaid.toLocaleString('id-ID')}) kurang dari total belanja (Rp ${totalAmount.toLocaleString('id-ID')})`,
        'INSUFFICIENT_PAYMENT'
      );
    }

    const changeAmount = cashPaid - totalAmount;
    const trxId = generatePrefixedId('TRX');
    const cashierLabel = formatActorLabel(currentUser);

    await transactionRepository.createTransaction(
      {
        id: trxId,
        customer_name: customerName,
        cashier_id: currentUser.id,
        cashier_name: cashierLabel,
        total_amount: totalAmount,
        cash_paid: cashPaid,
        change_amount: changeAmount,
        payment_method: paymentMethod,
      },
      conn
    );

    for (const entry of lockedItems) {
      await transactionRepository.createTransactionItem(
        {
          transaction_id: trxId,
          product_id: entry.product.id,
          product_name: entry.product.product_name,
          qty: entry.qty,
          cost_price: entry.costPrice,
          selling_price: entry.sellingPrice,
          subtotal: entry.subtotal,
          unit: entry.product.unit,
        },
        conn
      );

      await productRepository.updateProductStock(
        entry.product.id,
        entry.newStock,
        conn
      );

      await stockRepository.createStockMutation(
        {
          id: generatePrefixedId('MUT'),
          productId: entry.product.id,
          productName: entry.product.product_name,
          mutationType: 'Penjualan POS',
          qtyDelta: -entry.qty,
          finalStock: entry.newStock,
          actorName: cashierLabel,
          notes: `Struk ${trxId}`,
        },
        conn
      );
    }

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Transaksi Kasir POS',
        details: `Menyelesaikan transaksi ${trxId} senilai Rp ${totalAmount.toLocaleString('id-ID')} (${paymentMethod})`,
        badgeClass: 'badge-success',
      },
      conn
    );

    const waConfig = await whatsappRepository.getWhatsappConfig(conn);
    if (waConfig) {
      if (Boolean(waConfig.notify_owner_on_sale)) {
        const waId = generatePrefixedId('WA-MSG');
        const waContent = `*WARUNG KLONTONG HAJI LUBIS*\nNOTIFIKASI TRANSAKSI BARU\nNo. Struk: ${trxId}\nKasir: ${cashierLabel}\nPelanggan: ${customerName}\nTotal: Rp ${totalAmount.toLocaleString('id-ID')} (${paymentMethod})`;
        await whatsappRepository.createWhatsappLog(
          {
            id: waId,
            msgType: 'Transaksi POS',
            recipientName: waConfig.owner_name,
            recipientPhone: waConfig.active_number,
            deliveryStatus: 'Menunggu',
            summary: `Notifikasi Transaksi Baru ${trxId} (Rp ${totalAmount.toLocaleString('id-ID')})`,
            content: waContent,
          },
          conn
        );
        pendingWaMessages.push({
          id: waId,
          target: waConfig.active_number,
          message: waContent,
        });
      }

      if (Boolean(waConfig.notify_low_stock)) {
        for (const entry of lockedItems) {
          if (entry.newStock <= toInt(entry.product.min_stock)) {
            const waId = generatePrefixedId('WA-MSG');
            const waContent = `*WARUNG KLONTONG HAJI LUBIS*\nPERINGATAN STOK MENIPIS\nProduk: ${entry.product.product_name} (${entry.product.id})\nStok Saat Ini: ${entry.newStock} ${entry.product.unit}\nBatas Minimal: ${entry.product.min_stock} ${entry.product.unit}`;
            await whatsappRepository.createWhatsappLog(
              {
                id: waId,
                msgType: 'Peringatan Stok',
                recipientName: waConfig.owner_name,
                recipientPhone: waConfig.active_number,
                deliveryStatus: 'Menunggu',
                summary: `Peringatan Stok Menipis: ${entry.product.product_name} sisa ${entry.newStock} ${entry.product.unit}`,
                content: waContent,
              },
              conn
            );
            pendingWaMessages.push({
              id: waId,
              target: waConfig.active_number,
              message: waContent,
            });
          }
        }
      }
    }

    const createdTrx = await transactionRepository.findTransactionById(trxId, conn);
    const createdItems = await transactionRepository.findItemsByTransactionIds([trxId], conn);
    return formatTransaction(createdTrx, createdItems);
  });

  // Kirim notifikasi WhatsApp via Fonnte setelah transaksi SQL berhasil commit
  for (const msg of pendingWaMessages) {
    const sendRes = await fonnteService.sendWhatsAppMessage({
      target: msg.target,
      message: msg.message,
    });
    await whatsappRepository.updateWhatsappLogStatus(msg.id, sendRes.deliveryStatus);
  }

  return resultTrx;
};

/**
 * Membatalkan transaksi (Void) khusus Pemilik/Admin, mengembalikan stok,
 * dan mencatat mutasi 'Pembatalan Transaksi' + audit_logs dalam 1 transaksi SQL.
 */
export const cancelTransaction = async (id, payload, currentUser) => {
  const cleanId = requireNonEmptyString(id, 'id');
  const cancelReason = requireNonEmptyString(payload.cancel_reason, 'cancel_reason');
  const canceledBy = formatActorLabel(currentUser);

  return withTransaction(async (conn) => {
    const trx = await transactionRepository.findTransactionByIdForUpdate(cleanId, conn);
    if (!trx) {
      throw new AppError(
        404,
        `Transaksi '${cleanId}' tidak ditemukan`,
        'TRANSACTION_NOT_FOUND'
      );
    }

    if (trx.trx_status === 'Dibatalkan') {
      throw new AppError(
        409,
        `Transaksi '${cleanId}' sudah dibatalkan sebelumnya`,
        'ALREADY_CANCELED'
      );
    }

    const items = await transactionRepository.findItemsByTransactionIds([cleanId], conn);
    const sortedItems = [...items].sort((a, b) =>
      a.product_id.localeCompare(b.product_id)
    );

    for (const item of sortedItems) {
      const product = await productRepository.findProductByIdForUpdate(
        item.product_id,
        conn,
        { activeOnly: false }
      );
      if (product) {
        const restoredStock = toInt(product.stock) + toInt(item.qty);
        await productRepository.updateProductStock(product.id, restoredStock, conn);
        await stockRepository.createStockMutation(
          {
            id: generatePrefixedId('MUT'),
            productId: product.id,
            productName: product.product_name,
            mutationType: 'Pembatalan Transaksi',
            qtyDelta: toInt(item.qty),
            finalStock: restoredStock,
            actorName: canceledBy,
            notes: `Void ${cleanId}: ${cancelReason}`,
          },
          conn
        );
      }
    }

    await transactionRepository.markTransactionCanceled(
      cleanId,
      { canceledBy, cancelReason },
      conn
    );

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Pembatalan Transaksi',
        details: `Membatalkan transaksi ${cleanId} dengan alasan: ${cancelReason}`,
        badgeClass: 'badge-danger',
      },
      conn
    );

    const updated = await transactionRepository.findTransactionById(cleanId, conn);
    return {
      id: updated.id,
      trx_status: updated.trx_status,
      canceled_at: updated.canceled_at,
      canceled_by: updated.canceled_by,
      cancel_reason: updated.cancel_reason,
    };
  });
};
