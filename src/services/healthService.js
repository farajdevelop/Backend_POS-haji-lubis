import {
  checkDatabaseConnection,
  getStoreSettings,
} from '../repositories/healthRepository.js';

/**
 * Merangkai status kesehatan server, koneksi database, dan informasi toko.
 */
export const getHealthStatus = async () => {
  const isDbConnected = await checkDatabaseConnection();
  const storeRow = await getStoreSettings();

  const store = storeRow
    ? {
        store_name: storeRow.store_name,
        store_tagline: storeRow.store_tagline,
        address: storeRow.address,
        app_version: storeRow.app_version,
        is_demo: Boolean(storeRow.is_demo),
      }
    : null;

  return {
    status: 'ok',
    database: isDbConnected ? 'connected' : 'disconnected',
    store,
  };
};
