import { withTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { generatePrefixedId, generateShortId } from '../utils/idGenerator.js';
import {
  requireNonEmptyString,
  requireNonNegativeInt,
  requirePositiveInt,
} from '../utils/validators.js';
import * as categoryRepository from '../repositories/categoryRepository.js';
import * as productRepository from '../repositories/productRepository.js';
import * as stockRepository from '../repositories/stockRepository.js';
import * as auditRepository from '../repositories/auditRepository.js';

const formatProduct = (row) => ({
  id: row.id,
  code: row.code,
  barcode: row.barcode,
  product_name: row.product_name,
  category_id: Number(row.category_id),
  category_name: row.category_name,
  cost_price: Math.round(Number(row.cost_price)),
  selling_price: Math.round(Number(row.selling_price)),
  stock: Math.round(Number(row.stock)),
  min_stock: Math.round(Number(row.min_stock)),
  unit: row.unit,
});

const formatActorLabel = (user) => {
  const roleLabel = user.user_role === 'Pemilik/Admin' ? 'Pemilik' : 'Kasir';
  return `${user.full_name} (${roleLabel})`;
};

const normalizeOptionalBarcode = (barcode) => {
  if (barcode === undefined || barcode === null) {
    return null;
  }
  if (typeof barcode !== 'string') {
    throw new AppError(400, "Field 'barcode' harus berupa string", 'VALIDATION_ERROR');
  }
  const trimmed = barcode.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const validateProductPayload = (payload, { isCreate = false } = {}) => {
  const code = requireNonEmptyString(payload.code, 'code');
  const barcode = normalizeOptionalBarcode(payload.barcode);
  const productName = requireNonEmptyString(payload.product_name, 'product_name');
  const categoryId = requirePositiveInt(payload.category_id, 'category_id');
  const costPrice = requireNonNegativeInt(payload.cost_price, 'cost_price');
  const sellingPrice = requireNonNegativeInt(payload.selling_price, 'selling_price');

  const minStock =
    payload.min_stock === undefined
      ? 5
      : requireNonNegativeInt(payload.min_stock, 'min_stock');

  const unit =
    payload.unit === undefined
      ? 'pcs'
      : requireNonEmptyString(payload.unit, 'unit');

  const data = {
    code,
    barcode,
    product_name: productName,
    category_id: categoryId,
    cost_price: costPrice,
    selling_price: sellingPrice,
    min_stock: minStock,
    unit,
  };

  if (isCreate) {
    data.stock =
      payload.stock === undefined
        ? 0
        : requireNonNegativeInt(payload.stock, 'stock');
  }

  return data;
};

const throwDuplicateError = (duplicate, code) => {
  if (duplicate.code === code) {
    throw new AppError(
      409,
      `Kode produk '${code}' sudah terdaftar`,
      'DUPLICATE_PRODUCT_CODE'
    );
  }
  throw new AppError(
    409,
    `Barcode '${duplicate.barcode}' sudah terdaftar pada produk lain`,
    'DUPLICATE_PRODUCT_BARCODE'
  );
};

/**
 * Mengambil seluruh kategori produk.
 */
export const getCategories = async () => {
  const rows = await categoryRepository.findAllCategories();
  return rows.map((row) => ({
    id: Number(row.id),
    category_name: row.category_name,
  }));
};

/**
 * Mengambil daftar produk aktif dengan filter dan pagination.
 */
export const listProducts = async (query) => {
  const q = typeof query.q === 'string' ? query.q.trim() : '';

  let categoryId = null;
  if (query.category_id !== undefined && query.category_id !== '') {
    categoryId = requirePositiveInt(query.category_id, 'category_id');
  }

  const lowStock = String(query.low_stock || 'false').toLowerCase() === 'true';

  const page = query.page === undefined ? 1 : requirePositiveInt(query.page, 'page');
  const rawLimit = query.limit === undefined ? 50 : requirePositiveInt(query.limit, 'limit');
  const limit = Math.min(rawLimit, 100);
  const offset = (page - 1) * limit;

  const { rows, total } = await productRepository.findProducts({
    q,
    categoryId,
    lowStock,
    limit,
    offset,
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rows.map(formatProduct),
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
};

/**
 * Lookup produk cepat berdasarkan barcode.
 */
export const getProductByBarcode = async (barcode) => {
  const cleanBarcode = requireNonEmptyString(barcode, 'barcode');
  const row = await productRepository.findProductByBarcode(cleanBarcode);
  if (!row) {
    throw new AppError(
      404,
      `Produk dengan barcode '${cleanBarcode}' tidak ditemukan`,
      'PRODUCT_NOT_FOUND'
    );
  }
  return formatProduct(row);
};

/**
 * Mengambil detail produk berdasarkan ID.
 */
export const getProductById = async (id) => {
  const cleanId = requireNonEmptyString(id, 'id');
  const row = await productRepository.findProductById(cleanId);
  if (!row) {
    throw new AppError(
      404,
      `Produk dengan ID '${cleanId}' tidak ditemukan`,
      'PRODUCT_NOT_FOUND'
    );
  }
  return formatProduct(row);
};

/**
 * Menambahkan produk baru beserta mutasi Stok Awal (jika stock > 0) dalam 1 transaksi SQL.
 */
export const createProduct = async (payload, currentUser) => {
  const productData = validateProductPayload(payload, { isCreate: true });

  return withTransaction(async (conn) => {
    const category = await categoryRepository.findCategoryById(
      productData.category_id,
      conn
    );
    if (!category) {
      throw new AppError(
        404,
        `Kategori dengan ID ${productData.category_id} tidak ditemukan`,
        'CATEGORY_NOT_FOUND'
      );
    }

    const duplicate = await productRepository.findDuplicateByCodeOrBarcode(
      { code: productData.code, barcode: productData.barcode },
      conn
    );
    if (duplicate) {
      throwDuplicateError(duplicate, productData.code);
    }

    const newProductId = generateShortId('PRD');
    await productRepository.createProduct(
      { id: newProductId, ...productData },
      conn
    );

    if (productData.stock > 0) {
      await stockRepository.createStockMutation(
        {
          id: generatePrefixedId('MUT'),
          productId: newProductId,
          productName: productData.product_name,
          mutationType: 'Stok Awal',
          qtyDelta: productData.stock,
          finalStock: productData.stock,
          actorName: formatActorLabel(currentUser),
          notes: 'Stok awal produk baru',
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
        actionName: 'Tambah Produk',
        details: `Menambahkan produk ${productData.product_name} (${productData.code}) dengan stok awal ${productData.stock} ${productData.unit}`,
        badgeClass: 'badge-success',
      },
      conn
    );

    const created = await productRepository.findProductById(newProductId, conn);
    return formatProduct(created);
  });
};

/**
 * Memperbarui detail produk dalam transaksi SQL.
 */
export const updateProduct = async (id, payload, currentUser) => {
  const cleanId = requireNonEmptyString(id, 'id');
  const productData = validateProductPayload(payload, { isCreate: false });

  return withTransaction(async (conn) => {
    const existing = await productRepository.findProductById(cleanId, conn);
    if (!existing) {
      throw new AppError(
        404,
        `Produk dengan ID '${cleanId}' tidak ditemukan`,
        'PRODUCT_NOT_FOUND'
      );
    }

    const category = await categoryRepository.findCategoryById(
      productData.category_id,
      conn
    );
    if (!category) {
      throw new AppError(
        404,
        `Kategori dengan ID ${productData.category_id} tidak ditemukan`,
        'CATEGORY_NOT_FOUND'
      );
    }

    const duplicate = await productRepository.findDuplicateByCodeOrBarcode(
      { code: productData.code, barcode: productData.barcode, excludeId: cleanId },
      conn
    );
    if (duplicate) {
      throwDuplicateError(duplicate, productData.code);
    }

    await productRepository.updateProduct(cleanId, productData, conn);

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Ubah Produk',
        details: `Memperbarui data produk ${productData.product_name} (${cleanId})`,
        badgeClass: 'badge-info',
      },
      conn
    );

    const updated = await productRepository.findProductById(cleanId, conn);
    return formatProduct(updated);
  });
};

/**
 * Menghapus produk (hard delete jika belum bertransaksi/mutasi, soft delete jika sudah ada histori).
 */
export const deleteProduct = async (id, currentUser) => {
  const cleanId = requireNonEmptyString(id, 'id');

  return withTransaction(async (conn) => {
    const existing = await productRepository.findProductById(cleanId, conn);
    if (!existing) {
      throw new AppError(
        404,
        `Produk dengan ID '${cleanId}' tidak ditemukan`,
        'PRODUCT_NOT_FOUND'
      );
    }

    const hasReferences = await productRepository.hasProductReferences(cleanId, conn);
    let deletedMode = 'hard';

    if (hasReferences) {
      await productRepository.softDeleteProduct(cleanId, conn);
      deletedMode = 'soft';
    } else {
      await productRepository.hardDeleteProduct(cleanId, conn);
    }

    await auditRepository.createAuditLog(
      {
        id: generatePrefixedId('AUD'),
        actorId: currentUser.id,
        actorName: currentUser.full_name,
        actorRole: currentUser.user_role,
        actionName: 'Hapus Produk',
        details: `${deletedMode === 'soft' ? 'Menonaktifkan' : 'Menghapus'} produk ${existing.product_name} (${cleanId})`,
        badgeClass: 'badge-warning',
      },
      conn
    );

    return {
      id: cleanId,
      deleted_mode: deletedMode,
    };
  });
};
