# SIHADIR – Sistem Informasi Absensi dan Monitoring Kehadiran Siswa dan Guru Berbasis Barcode

**Mitra Proyek:** SDN Cimacan 2  
**Cakupan:** Fondasi Sistem Sprint 1 – Sprint 3 (RBAC 5 Aktor, 12 Tabel MySQL, Master Data, Import Siswa, Generate & Cetak Barcode)

---

## Tech Stack
- **Backend:** Node.js (Express), MySQL (`mysql2`), JWT, `bcryptjs`, `zod`, `multer`, `xlsx`
- **Frontend:** React 19, Vite, Tailwind CSS, React Router, Lucide Icons, `qrcode`, `jspdf`, `html5-qrcode`
- **Database:** MySQL 8.0+ (12 tabel sesuai PRD + indexing pada `nis`, `nip`, `code`, `date`)

---

## Struktur Direktori
```text
sihadir-capstone/
├── backend/
│   ├── src/
│   │   ├── config/         # Konfigurasi database & environment
│   │   ├── db/             # Skrip migrasi 12 tabel & seeder 5 aktor
│   │   ├── middlewares/    # Autentikasi JWT, RBAC role check, validasi
│   │   ├── routes/         # RESTful API endpoints
│   │   └── utils/          # Audit logger & helpers
│   ├── tests/              # Automated unit & integration tests (RBAC, Auth, CRUD)
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/     # Layout responsif, Sidebar dinamis per role, Modal, Kartu Barcode
│   │   ├── context/        # AuthContext
│   │   ├── pages/          # Halaman per modul & dashboard 5 aktor
│   │   └── services/       # API client & PDF/QR generator
└── product_requirements_document_prd_sihadir_target_sprint_3.md
```

---

## Instalasi & Menjalankan Secara Lokal

### 1. Prasyarat
- Node.js >= 20
- MySQL 8.0+ (misal melalui Laragon)

### 2. Setup Backend & Database
```powershell
cd backend
copy .env.example .env
# Sesuaikan konfigurasi DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET di .env

npm install
npm run migrate
npm run seed
npm run dev
```

### 3. Setup Frontend
```powershell
cd frontend
npm install
npm run dev
```
Aplikasi frontend berjalan di `http://localhost:5173` dan API backend di `http://localhost:5000`.

---

## Akun Default (Seeder)
Password semua akun demo adalah: `password123`

| Role | Username | Akses Utama |
| :--- | :--- | :--- |
| `admin` | `admin` | Akses penuh CRUD User, Siswa, Guru, Kelas, Jadwal, Barcode, Audit Log |
| `petugas` | `petugas` | Halaman pemindaian barcode (`html5-qrcode`) & pencatatan harian |
| `wali_kelas` | `walikelas1a` | Daftar siswa kelas yang diampu, kesiapan verifikasi izin & rujukan BK |
| `guru_bk` | `gurubk` | Kesiapan modul tindak lanjut & daftar rujukan BK |
| `kepsek` | `kepsek` | Akses baca (*read-only*) laporan, statistik data master, & progres |

---

## Pengujian
```powershell
cd backend
npm test
```
