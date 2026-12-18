# Backend REST API — POS Web Warung Klontong Haji Lubis

Backend REST API berbasis **Node.js + Express.js + MySQL 8+** (`mysql2/promise` tanpa ORM) untuk sistem POS Web Warung Klontong Haji Lubis.

---

## 1. Prasyarat
- **Node.js** v18+ (disarankan v20+ / v22+)
- **MySQL** 8.0+

---

## 2. Import Database (`demoData.sql`)
Import skema 11 tabel dan data demo awal dari [demoData.sql](../database/demoData.sql):

```bash
mysql -u root -p < ../database/demoData.sql
```

Database yang dibuat: `pos_warung_haji_lubis`.

Akun demo bawaan:
- **Pemilik/Admin:** `username`: `admin`, `password`: `admin123`
- **Kasir:** `username`: `kasir`, `password`: `kasir123`

---

## 3. Konfigurasi Environment (`.env`)
Salin `.env.example` menjadi `.env` di dalam folder `backend/`:

```bash
cp .env.example .env
```

Sesuaikan nilai bila diperlukan:
```env
PORT=5000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=pos_warung_haji_lubis
JWT_SECRET=ganti_dengan_secret_lokal
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:5173
```

---

## 4. Menjalankan Backend Bersama Frontend
1. Instal dependensi backend (sekali saja):
   ```bash
   cd backend
   npm install
   ```
2. Jalankan server backend:
   ```bash
   npm run dev
   ```
   Server berjalan di `http://localhost:5000` dengan base path `/api/v1`.
3. Jalankan frontend React+Vite di root proyek (default port `http://localhost:5173`, sudah diizinkan oleh `CORS_ORIGIN`).

---

## 5. Daftar Endpoint `/api/v1`

| Modul | Method & Path | Akses Role |
| :--- | :--- | :--- |
| **Health** | `GET /api/v1/health` | Public |
| **Auth** | `POST /api/v1/auth/login` | Public |
| **Auth** | `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `PATCH /api/v1/auth/password` | Semua Role |
| **Dashboard** | `GET /api/v1/dashboard/summary`, `GET /api/v1/dashboard/charts` | Semua Role |
| **Categories** | `GET /api/v1/categories` | Semua Role |
| **Products** | `GET /api/v1/products`, `GET /api/v1/products/barcode/:barcode`, `GET /api/v1/products/:id` | Semua Role |
| **Products** | `POST /api/v1/products`, `PUT /api/v1/products/:id`, `DELETE /api/v1/products/:id` | `Pemilik/Admin` |
| **Transactions** | `GET /api/v1/transactions`, `GET /api/v1/transactions/:id`, `POST /api/v1/transactions` | Semua Role |
| **Transactions** | `POST /api/v1/transactions/:id/cancel` | `Pemilik/Admin` |
| **Stock** | `GET /api/v1/stock/mutations`, `POST /api/v1/stock/inbound`, `POST /api/v1/stock/opname` | `Pemilik/Admin` |
| **Reports** | `GET /api/v1/reports/sales`, `GET /api/v1/reports/export?format=csv\|json` | `Pemilik/Admin` |
| **WhatsApp** | `GET/PUT /api/v1/whatsapp/config`, `GET/POST/DELETE /api/v1/whatsapp/logs` | `Pemilik/Admin` |
| **Users & Audit** | `GET/POST /api/v1/users`, `PATCH /api/v1/users/:id/status`, `GET /api/v1/audit-logs` | `Pemilik/Admin` |
