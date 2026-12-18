import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';

const server = app.listen(env.port, () => {
  console.log(
    `Server POS Warung Klontong Haji Lubis berjalan pada http://localhost:${env.port} (${env.nodeEnv})`
  );
});

const shutdown = async (signal) => {
  console.log(`Menerima sinyal ${signal}. Menutup server...`);
  server.close(async () => {
    try {
      await pool.end();
      console.log('Pool koneksi MySQL ditutup.');
      process.exit(0);
    } catch (error) {
      console.error('Gagal menutup pool koneksi MySQL:', error);
      process.exit(1);
    }
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
