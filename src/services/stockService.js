import { withTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { generatePrefixedId } from '../utils/idGenerator.js';
import {
  requireNonEmptyString,
  requireNonNegativeInt,
  requirePositiveInt,
} from '../utils/validators.js';
import * as stockRepository from '../repositories/stockRepository.js';
import * as productRepository from '../repositories/productRepository.js';
import * as auditRepository from '../repositories/auditRepository.js';
import * as whatsappRepository from '../repositories/whatsappRepository.js';
import * as fonnteService from './fonnteService.js';

const ALLOWED_MUTATION_TYPES = new Set([
  'Penjualan POS',
  'Barang Masuk',
  'Penyesuaian Fisik',
  'Stok Awal',
  'Pembatalan Transaksi',
]);

const toInt = (val) => Math.round(Number(val || 0));

const formatActorLabel = (user) => {
  const roleLabel = user.user_role === 'Pemilik/Admin' ? 'Pemilik' : 'Kasir';
  return `${user.full_name} (${roleLabel})`;
};

/**
 * Mengambil riwayat mutasi stok dengan filter & pagination.
 */
export const listMutations = async (query) => {
  const productId =
    typeof query.product_id === 'string' && query.product_id.trim()
      ? query.product_id.trim()
      : null;

  const mutationType =
    typeof query.type === 'string' && query.type.trim()
      ? query.type.trim()
      : null;

  if (mutationType && !ALLOWED_MUTATION_TYPES.has(mutationType)) {
    throw new AppError(
      400,
      "Parameter 'type' tidak valid",
      'VALIDATION_ERROR'
    );
  }

  const page = query.page === undefined ? 1 : requirePositiveInt(query.page, 'page');
  const rawLimit = query.limit === undefined ? 50 : requirePositiveInt(query.limit, 'limit');
  const limit = Math.min(rawLimit, 100);
  const offset = (page - 1) * limit;

  const { rows, total } = await stockRepository.findStockMutations({
    productId,
    mutationType,
    limit,
    offset,
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rows.map((row) => ({
      id: row.id,
      mutation_time: row.mutation_time,
      product_id: row.product_id,
      product_name: row.product_name,
      mutation_type: row.mutation_type,
      qty_delta: toInt(row.qty_delta),
      final_stock: toInt(row.final_stock),
      actor_name: row.actor_name,
      notes: row.notes,
    })),
    meta: { page, limit, total, totalPages },
  };
};

/**
 * Mencatat barang masuk (inbound/kulakan) secara atomik.
 */
export const recordInbound = async (payload, currentUser) => {
  const productId = requireNonEmptyString(payload.product_id, 'product_id');
  const qty = requirePositiveInt(payload.qty, 'qty');
  const source =
    typeof payload.source === 'string' ? payload.source.trim() : '';
  const notes =
    typeof payload.notes === 'string' ? payload.notes.trim() : '';

  const combinedNotes = [source, notes].filter(Boolean).join(' - ') || 'Barang masuk';
  const actorLabel = formatActorLabel(currentUser);

  let pendingWa = null;

  const result = await withTransaction(async (conn) => {
    const product = await productRepository.findProductByIdForUpdate(
      productId,
      conn,
      { activeOnly: true }
    );
    if (!product) {
      throw new AppError(
        404,
        `Produk '${productId}' tidak ditemukan`,
        'PRODUCT_NOT_FOUND'
      );
    }

    const previousStock = toInt(product.stock);
    const finalStock = previousStock + qty;

    await productRepository.updateProductStock(productId, finalStock, conn);

    const mutationId = generatePrefixedId('MUT');
    await stockRepository.createStockMutation(
      {
        id: mutationId,
        productId,
        productName: product.product_name,
        mutationType: 'Barang Masuk',
        qtyDelta: qty,
        finalStock,
        actorName: actorLabel,
        notes: combinedNotes,
      },
      conn
    );

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Pencatatan Barang Masuk',
        details: `Restok ${product.product_name} (+${qty} ${product.unit}) — ${combinedNotes}`,
        badgeClass: 'badge-info',
      },
      conn
    );

    const waConfig = await whatsappRepository.getWhatsappConfig(conn);
    if (waConfig && Boolean(waConfig.notify_stock_inbound)) {
      const waId = generatePrefixedId('WA-MSG');
      const waContent = `*WARUNG KLONTONG HAJI LUBIS*\nNOTIFIKASI BARANG MASUK\nProduk: ${product.product_name}\nJumlah Masuk: +${qty} ${product.unit}\nStok Terbaru: ${finalStock} ${product.unit}\nCatatan: ${combinedNotes}`;
      await whatsappRepository.createWhatsappLog(
        {
          id: waId,
          msgType: 'Barang Masuk',
          recipientName: waConfig.owner_name,
          recipientPhone: waConfig.active_number,
          deliveryStatus: 'Menunggu',
          summary: `Barang Masuk: ${product.product_name} (+${qty} ${product.unit})`,
          content: waContent,
        },
        conn
      );
      pendingWa = {
        id: waId,
        target: waConfig.active_number,
        message: waContent,
      };
    }

    return {
      mutation_id: mutationId,
      product_id: productId,
      product_name: product.product_name,
      previous_stock: previousStock,
      qty_added: qty,
      final_stock: finalStock,
      notes: combinedNotes,
    };
  });

  if (pendingWa) {
    const sendRes = await fonnteService.sendWhatsAppMessage({
      target: pendingWa.target,
      message: pendingWa.message,
    });
    await whatsappRepository.updateWhatsappLogStatus(pendingWa.id, sendRes.deliveryStatus);
  }

  return result;
};

/**
 * Mencatat penyesuaian stok fisik (Stock Opname) secara atomik.
 */
export const recordOpname = async (payload, currentUser) => {
  const productId = requireNonEmptyString(payload.product_id, 'product_id');
  const finalStock = requireNonNegativeInt(payload.final_stock, 'final_stock');
  const reason = requireNonEmptyString(payload.reason, 'reason');
  const actorLabel = formatActorLabel(currentUser);

  return withTransaction(async (conn) => {
    const product = await productRepository.findProductByIdForUpdate(
      productId,
      conn,
      { activeOnly: true }
    );
    if (!product) {
      throw new AppError(
        404,
        `Produk '${productId}' tidak ditemukan`,
        'PRODUCT_NOT_FOUND'
      );
    }

    const previousStock = toInt(product.stock);
    const qtyDelta = finalStock - previousStock;

    await productRepository.updateProductStock(productId, finalStock, conn);

    const mutationId = generatePrefixedId('MUT');
    await stockRepository.createStockMutation(
      {
        id: mutationId,
        productId,
        productName: product.product_name,
        mutationType: 'Penyesuaian Fisik',
        qtyDelta,
        finalStock,
        actorName: actorLabel,
        notes: reason,
      },
      conn
    );

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Penyesuaian Stok Fisik',
        details: `Stock opname ${product.product_name} dari ${previousStock} menjadi ${finalStock} (${qtyDelta >= 0 ? `+${qtyDelta}` : qtyDelta}) — ${reason}`,
        badgeClass: 'badge-warning',
      },
      conn
    );

    return {
      mutation_id: mutationId,
      product_id: productId,
      product_name: product.product_name,
      previous_stock: previousStock,
      qty_delta: qtyDelta,
      final_stock: finalStock,
      reason,
    };
  });
};
