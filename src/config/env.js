import dotenv from 'dotenv';

dotenv.config();

const parsePositiveInt = (value, fallback, name) => {
  if (value === undefined || value === '') {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Konfigurasi environment ${name} harus berupa bilangan bulat positif.`);
  }

  return parsed;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const dbName = process.env.DB_NAME || 'pos_warung_haji_lubis';
if (!dbName.trim()) {
  throw new Error('Konfigurasi environment DB_NAME tidak boleh kosong.');
}

const jwtSecret = process.env.JWT_SECRET || 'ganti_dengan_secret_lokal';
if (isProduction && (!process.env.JWT_SECRET || jwtSecret === 'ganti_dengan_secret_lokal')) {
  throw new Error('Konfigurasi environment JWT_SECRET wajib diisi dengan secret yang aman di mode production.');
}

export const env = {
  port: parsePositiveInt(process.env.PORT, 5000, 'PORT'),
  nodeEnv,
  isProduction,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parsePositiveInt(process.env.DB_PORT, 3306, 'DB_PORT'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: dbName,
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  fonnteToken: (process.env.FONNTE_TOKEN || '').trim(),
};
