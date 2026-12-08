# Product Requirements Document (PRD)
## SIHADIR – Sistem Informasi Absensi dan Monitoring Kehadiran Siswa dan Guru Berbasis Barcode

* **Mitra Proyek:** SDN Cimacan 2
* **Versi Dokumen:** 1.0 (Fokus Akselerasi Penyelesaian Sprint 1 – Sprint 3)
* **Tanggal Target Penyelesaian Sprint 3:** 14 Desember 2026
* **Tech Stack Utama:** Web Responsif, MySQL, RESTful API, Barcode Generator & Scanner (`html5-qrcode`)

---

## 1. Ringkasan Eksekutif & Tujuan Akselerasi
Dokumen ini merangkum spesifikasi produk dari dokumen *Project Charter* dan *SRS* menjadi panduan eksekusi teknis yang ringkas dan siap *coding*. Mengingat jadwal proyek telah memasuki minggu ke-6, fokus utama PRD ini adalah memadatkan proses pengembangan agar seluruh fondasi sistem (**Sprint 1 hingga Sprint 3**) selesai dalam waktu singkat, sehingga tim siap masuk ke pengembangan fitur inti (*Barcode Scan* & *Alur BK*) pada Sprint 4.

### Target Selesai pada Akhir Sprint 3 (Definition of Done):
1. Repositori GitHub terstruktur dengan *branching* dan *database migration* aktif.
2. Skema *database* MySQL untuk 11 entitas utama telah terimplementasi.
3. Sistem Autentikasi (*Login/Logout*) dan Otorisasi berbasis peran (**RBAC**) untuk 5 aktor berfungsi.
4. Modul pengelolaan **Data Master** (Siswa, Guru, Kelas, Jadwal, dan Akun Pengguna) beserta fitur *Generate Barcode* dasar selesai dan teruji.

---

## 2. Daftar Aktor & Hak Akses (RBAC)
Sistem wajib membatasi akses halaman dan *endpoint* API berdasarkan 5 peran berikut:

| Peran (Role) | Kode Role | Hak Akses Utama (Cakupan Sprint 3 & Seterusnya) |
| :--- | :--- | :--- |
| **Admin / Tata Usaha** | `admin` | Akses penuh (CRUD) ke Akun Pengguna, Data Siswa, Data Guru, Data Kelas, Data Jadwal, Generate/Cetak Barcode, Kelola Absensi, & Laporan. |
| **Petugas Absensi** | `petugas` | Akses terbatas ke halaman pemindaian barcode (*Scan*) dan pencatatan kehadiran harian. |
| **Guru / Wali Kelas** | `wali_kelas` | Melihat data siswa di kelasnya, verifikasi izin/sakit, menerima peringatan alpa 3 hari, & merujuk siswa ke Guru BK. |
| **Guru BK** | `guru_bk` | Melihat daftar siswa rujukan, mengelola formulir tindak lanjut, *to-do list* kasus, & unggah lampiran dokumentasi. |
| **Kepala Sekolah** | `kepsek` | Akses baca (*Read-only*) ke seluruh laporan absensi, grafik statistik kehadiran, dan progres tindak lanjut BK. |

---

## 3. Kebutuhan Fungsional (Prioritas Sprint 3)

### Modul A: Autentikasi & Manajemen Akun (`FR-01`, `FR-05`, `FR-11`, `FR-17`, `FR-22`, `FR-26`)
* **Login Multi-Role:** Pengguna masuk menggunakan `username` dan `password`. Kata sandi wajib disimpan dalam bentuk *hash* (misal: `bcrypt`).
* **Redirect Otomatis:** Setelah login berhasil, sistem mengarahkan pengguna ke *dashboard* sesuai `role` masing-masing.
* **Manajemen Akun (Admin):** Admin dapat membuat akun baru, mengubah profil/password, menentukan peran (`role`), dan menonaktifkan status akun (`aktif`/`nonaktif`).

### Modul B: Manajemen Data Master (`FR-02`, `FR-03`, `FR-04`)
* **Data Siswa:** CRUD data siswa meliputi Nama Lengkap, NIS/NISN (unik), Kelas, dan Status Aktif. Mendukung fitur *import* dari file Excel/CSV untuk mempercepat input data dari Dapodik.
* **Data Guru:** CRUD data guru meliputi Nama Lengkap, NIP/NUPTK (unik), Jabatan/Peran, dan Status Aktif.
* **Data Kelas & Jadwal:** CRUD data kelas (Nama Kelas, Tingkat 1–6, Wali Kelas yang ditugaskan) serta jadwal operasional harian (Hari, Jam Masuk, Batas Keterlambatan).

### Modul C: Persiapan Barcode (`FR-06`)
* **Generate Kode Unik:** Setiap kali data siswa atau guru baru ditambahkan, sistem otomatis menghasilkan string kode unik (misal: `SISWA-<NIS>` atau UUID) yang tersimpan di tabel `barcodes`.
* **Pratinjau & Cetak:** Admin dapat melihat gambar barcode/QR code per individu atau mencetak kartu absensi secara massal per kelas dalam format PDF.

---

## 4. Rancangan Skema Database (MySQL)
Untuk memastikan kesiapan menuju Sprint 4 dan 5, seluruh **11 tabel** berikut harus dibuat sejak Sprint 3 melalui skrip migrasi database:

1. **`users`**: `id`, `name`, `username` (unique), `password` (hashed), `role` (enum: `admin`, `petugas`, `wali_kelas`, `guru_bk`, `kepsek`), `is_active` (boolean), `timestamps`.
2. **`classes`**: `id`, `class_name` (misal: 1A, 6B), `grade_level` (int), `homeroom_teacher_id` (FK ke `teachers`), `timestamps`.
3. **`students`**: `id`, `nis` (unique), `full_name`, `class_id` (FK ke `classes`), `parent_phone`, `is_active` (boolean), `timestamps`.
4. **`teachers`**: `id`, `nip` (unique), `full_name`, `user_id` (FK nullable ke `users`), `is_active` (boolean), `timestamps`.
5. **`schedules`**: `id`, `class_id` (FK nullable), `day_of_week` (enum), `start_time` (time), `late_threshold` (time), `timestamps`.
6. **`barcodes`**: `id`, `code` (unique), `owner_type` (enum: `student`, `teacher`), `owner_id` (int), `status` (enum: `active`, `revoked`), `timestamps`.
7. **`attendances`** *(Siap pakai di Sprint 4)*: `id`, `barcode_id` (FK), `date` (date), `scan_time` (time), `status` (enum: `hadir`, `izin`, `sakit`, `alpa`), `notes`, `recorded_by` (FK ke `users`), `timestamps`.
8. **`leave_requests`** *(Siap pakai di Sprint 4)*: `id`, `student_id` (FK), `date` (date), `type` (enum: `izin`, `sakit`), `reason`, `verification_status` (enum: `pending`, `approved`, `rejected`), `verified_by` (FK ke `users`), `timestamps`.
9. **`bk_referrals`** *(Siap pakai di Sprint 5)*: `id`, `student_id` (FK), `referred_by` (FK ke `users`), `referral_date` (date), `reason`, `status` (enum: `dirujuk`, `diproses`, `selesai`), `timestamps`.
10. **`bk_follow_ups`** *(Siap pakai di Sprint 5)*: `id`, `referral_id` (FK), `handled_by` (FK ke `users`), `action_date` (date), `action_type` (enum: `panggil_siswa`, `hubungi_ortu`, `kunjungan_rumah`), `description`, `conclusion`, `due_date` (date), `is_completed` (boolean), `timestamps`.
11. **`attachments`** *(Siap pakai di Sprint 5)*: `id`, `follow_up_id` (FK), `file_name`, `file_path`, `file_type`, `uploaded_by` (FK ke `users`), `timestamps`.
12. **`audit_logs`** *(Keamanan NFR-07/13)*: `id`, `user_id` (FK), `action`, `table_name`, `record_id`, `old_values` (JSON), `new_values` (JSON), `created_at`.

---

## 5. Kebutuhan Non-Fungsional & Standar Teknis
* **Antarmuka Sederhana & Responsif:** Gunakan CSS framework siap pakai (seperti Tailwind CSS atau Bootstrap 5) dengan ukuran tombol dan teks yang jelas agar mudah dioperasikan oleh guru/staf yang kurang terbiasa dengan teknologi.
* **Keamanan & UU PDP:**
  * Terapkan *middleware* pengecekan peran (*role*) di setiap rute backend.
  * Validasi seluruh input form di sisi klien dan server untuk mencegah *SQL Injection* dan *XSS*.
  * Pastikan komunikasi berjalan di atas HTTPS saat *deployment*.
* **Performa:** Desain *query* database menggunakan *indexing* pada kolom pencarian utama (`nis`, `nip`, `code`, `date`) agar target pemindaian barcode **< 2 detik** tercapai di Sprint 4.

---

## 6. Checklist Eksekusi Cepat (Sprint 1 – Sprint 3)
Gunakan daftar periksa berikut untuk membagi tugas tim secara paralel agar selesai dalam 1 minggu:

- [ ] **Setup Repo & CI/CD Dasar (Lead Dev):** Buat repositori GitHub, *branch* `main` (protected) dan `develop`, serta dokumentasi singkat cara instalasi lokal (`README.md`).
- [ ] **Migrasi Database & Seeder (Lead Dev):** Jalankan migrasi untuk 12 tabel di atas dan buat *seeder* akun default untuk 5 aktor agar mudah diuji.
- [ ] **UI Template & Halaman Login (Designer / Frontend):** Pasang *layout* dashboard responsif (sidebar dinamis sesuai role) dan form Login.
- [ ] **API & Halaman CRUD Data Master (Lead Dev):** Selesaikan endpoint dan tampilan CRUD untuk Siswa, Guru, Kelas, Jadwal, dan Akun Pengguna.
- [ ] **Modul Generate Barcode (Lead Dev):** Integrasikan *library* pembuat barcode/QR code pada halaman detail Siswa dan Guru.
- [ ] **Verifikasi & Test Case Sprint 3 (QA Engineer):** Uji seluruh alur login 5 aktor, hak akses (memastikan non-admin tidak bisa membuka halaman admin), dan validasi input CRUD.