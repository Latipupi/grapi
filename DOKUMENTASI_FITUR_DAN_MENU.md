# 📚 Dokumentasi Lengkap Fitur & Menu Aplikasi Grapi (G-Apotek)

Dokumen ini merupakan referensi fungsional lengkap untuk setiap menu, sub-menu, dan fitur yang ada di aplikasi **Grapi (G-Apotek)** — *Platform Sistem Informasi Manajemen Apotek Modern (SaaS Multi-Tenant)*.

---

## 🗺️ 1. Peta Struktur Menu & Hak Akses (RBAC)

Aplikasi Grapi menerapkan kontrol akses berbasis peran (*Role-Based Access Control*) sehingga setiap pengguna hanya melihat menu yang sesuai dengan tanggung jawabnya.

| Menu / Sub-Menu | Route URL | Super Admin (`SYSTEM`) | Owner / Admin | Staff / Apoteker | Kasir (`CASHIER` / `KASIR`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Dashboard** | `/dashboard` | ✅ | ✅ | ✅ | ✅ |
| **Super Admin Panel** | `/dashboard/super-admin` | ✅ | ❌ | ❌ | ❌ |
| **Penjualan → POS Kasir** | `/dashboard/pos` | ❌ | ✅ | ❌ | ✅ |
| **Penjualan → Retur Penjualan** | `/dashboard/sales/returns` | ❌ | ✅ | ✅ | ✅ |
| **Inventory → Stok Barang** | `/dashboard/inventory` | ❌ | ✅ | ✅ | ❌ |
| **Inventory → Status Batch & Kadaluarsa** | `/dashboard/reports/digital-stock` | ❌ | ✅ | ✅ | ❌ |
| **Inventory → Stock Opname** | `/dashboard/inventory/opname` | ❌ | ✅ | ✅ | ✅ *(Terbatas)* |
| **Inventory → Transfer Stok** | `/dashboard/inventory/transfer` | ❌ | ✅ | ✅ | ✅ |
| **Inventory → Riwayat Mutasi** | `/dashboard/inventory/movements` | ❌ | ✅ | ✅ | ✅ |
| **Pembelian → Riwayat Pembelian** | `/dashboard/purchasing` | ❌ | ✅ | ✅ | ❌ |
| **Pembelian → Input Baru** | `/dashboard/purchasing/new` | ❌ | ✅ | ✅ | ✅ |
| **Master Data → Cabang** | `/dashboard/master/branches` | ❌ | ✅ | ❌ | ❌ |
| **Master Data → Kategori** | `/dashboard/master/categories` | ❌ | ✅ | ✅ | ❌ |
| **Master Data → Produk** | `/dashboard/master/products` | ❌ | ✅ | ✅ | ✅ |
| **Master Data → Rekomendasi Obat** | `/dashboard/master/product-relations` | ❌ | ✅ | ✅ | ❌ |
| **Master Data → Supplier** | `/dashboard/master/suppliers` | ❌ | ✅ | ✅ | ✅ |
| **Master Data → Pelanggan** | `/dashboard/master/customers` | ❌ | ✅ | ✅ | ✅ |
| **Master Data → Pengguna** | `/dashboard/master/users` | ❌ | ✅ | ❌ | ❌ |
| **Laporan → Ringkasan Laporan** | `/dashboard/reports` | ❌ | ✅ | ✅ | ❌ |
| **Laporan → Laporan Modal** | `/dashboard/reports/capital` | ❌ | ✅ | ❌ | ❌ |
| **Laporan → Stock Digital** | `/dashboard/reports/digital-stock` | ❌ | ✅ | ✅ | ❌ |
| **Laporan → Shift Kasir** | `/dashboard/reports/shifts` | ❌ | ✅ | ❌ | ❌ |
| **Laporan → Biaya Operasional** | `/dashboard/finance/expenses` | ❌ | ✅ | ✅ *(Harian saja)* | ❌ |
| **Laporan → Laba Rugi** | `/dashboard/reports/profit-loss` | ❌ | ✅ | ❌ | ❌ |
| **Hutang & Piutang** | `/dashboard/debts` | ❌ | ✅ | ✅ | ❌ |
| **Kalkulator Dosis** | `/dashboard/dosage-calculator` | ❌ | ✅ | ✅ | ✅ |
| **Pengaturan** | `/dashboard/settings` | ❌ | ✅ | ❌ | ❌ |
| **Pusat Bantuan** | `/dashboard/help` | ❌ | ✅ | ✅ | ❌ |

> **Catatan Akses:** Di bagian bawah sidebar tersedia tombol **Logout** dengan dialog konfirmasi, dan di pojok kanan atas header terdapat profil pengguna yang mengarah cepat ke menu **Pengaturan**.

---

## 🌐 2. Halaman Publik, Autentikasi & Kontrol Langganan

### 2.1 Landing Page (`/home`)
Halaman depan pemasaran produk Grapi sebelum login.
- **Hero & Keunggulan Fitur:** Menampilkan ringkasan POS Kasir, Inventori FEFO, Laporan Keuangan, dan Multi-Cabang.
- **Perbandingan Paket Langganan:**
  - `FREE_TRIAL`: Uji coba gratis 14 hari.
  - `BASIC_180K` (Rp 180.000/bln): Maks. 1 Cabang, 2 User.
  - `PRO_300K` (Rp 300.000/bln): Maks. 2 Cabang (Apotek + Gudang), 5 User, Transfer Stok Atomik & Komparasi Cabang.
  - `PRO_UNLIMITED` (Rp 500.000/bln): Unlimited Cabang & User, Analisis Laba Rugi Komprehensif.
- Tombol navigasi cepat ke **Masuk (`/login`)** dan **Daftar Gratis (`/register?plan=...`)**.

### 2.2 Registrasi Apotek Baru (`/register`)
Pendaftaran mandiri untuk tenant apotek baru dalam sistem SaaS multi-tenant.
- **Data Apotek:** ID Apotek unik (*Tenant ID*, mis. `sela-farma`), Nama Apotek, No. HP/Telepon, Alamat Pusat, dan Pilihan Paket Langganan.
- **Data Owner & Kredensial:** Nama Lengkap Owner, Email, Username, Password & Konfirmasi Password.
- Setelah mendaftar, status tenant awal adalah `PENDING` hingga diaktifkan oleh Super Admin.

### 2.3 Login (`/login`)
- Autentikasi menggunakan Username & Password berbasis JWT Token.
- Mendukung tombol *show/hide password* dan modal **Lupa Password** (panduan kontak admin untuk reset).

### 2.4 Paywall / Blokir Layanan Otomatis (`PaywallOverlay`)
- Jika tenant non-`SYSTEM` memiliki status billing **`PENDING`**, **`EXPIRED`**, atau **`SUSPENDED`**, seluruh tampilan dashboard otomatis terkunci dengan overlay informasi paket, tanggal jatuh tempo, langkah aktivasi/pembayaran, tombol **Konfirmasi via WhatsApp ke Admin**, dan tombol **Keluar Sesi**.

---

## 📊 3. Dashboard Utama (`/dashboard`)

Halaman ringkasan operasional harian apotek secara *real-time*.
- **Banner Selamat Datang & Akses Cepat:** Tombol pintas ke **Buka Kasir POS** dan **Cek Stok Barang**.
- **Filter Cabang:** Owner/Admin dapat melihat data **Semua Cabang (Konsolidasi)** atau memilih cabang tertentu; Kasir/Staff otomatis terkunci ke cabangnya.
- **4 Kartu Statistik Interaktif (Dapat Diklik):**
  1. **Penjualan Hari Ini** → mengarah ke Ringkasan Laporan.
  2. **Transaksi Hari Ini** → mengarah ke POS Kasir.
  3. **Obat Expired (+ Hampir Expired)** → mengarah ke Status Batch & Kadaluarsa dengan filter `EXPIRED`.
  4. **Stok Menipis** → mengarah ke Stok Barang dengan filter `low-stock`.
- **Grafik Tren Penjualan:** Grafik area (*Area Chart*) omset 7 hari terakhir yang diperbarui otomatis.
- **Aktivitas Terakhir:** Log singkat pergerakan stok masuk, penjualan keluar, dan penyesuaian dengan tautan ke **Riwayat Mutasi**.
- **Smart Alerts:** Panel peringatan khusus untuk daftar obat yang hampir/sudah kedaluwarsa dan stok di bawah batas aman.

---

## 🛡️ 4. Super Admin Panel (`/dashboard/super-admin`)

Hanya dapat diakses oleh akun pengelola pusat (`tenantId = SYSTEM`).
- **4 Kartu KPI SaaS:** Pendapatan Bulanan (**MRR**), Total Apotek Terdaftar, Apotek Aktif, dan Apotek Menunggak/Expired.
- **Manajemen Tenant Apotek:** Pencarian by ID/Nama Apotek dengan pagination.
- **Kelola Billing Tenant:** Mengubah paket langganan, status billing (`ACTIVE`, `PENDING`, `EXPIRED`, `SUSPENDED`), tanggal jatuh tempo, kuota maksimal user, kuota maksimal cabang, dan nominal biaya bulanan.
- **Suspend / Aktifkan Akses:** Menonaktifkan sementara atau mengaktifkan kembali akses login seluruh user milik tenant tertentu.
- **Reset Password Owner:** Fitur darurat bagi Super Admin untuk mereset password akun Owner apotek jika lupa password.

---

## 🛒 5. Menu Penjualan

### 5.1 POS Kasir (`/dashboard/pos`)
Antarmuka meja kasir berkecepatan tinggi dengan pemotongan stok **FEFO** (*First Expired First Out*) otomatis.
- **Manajemen Shift Kasir (Wajib):**
  - Sebelum bertransaksi, kasir wajib **Buka Shift** dengan memasukkan nominal **Modal Awal** laci kasir.
  - Saat selesai bertugas, kasir klik **Tutup Shift**, memasukkan jumlah **Kas Fisik Aktual**, lalu sistem menampilkan ringkasan shift (modal awal, penjualan tunai vs non-tunai, ekspektasi kas, dan selisih kas).
- **Katalog & Pencarian Cepat:** Cari obat berdasarkan Nama atau SKU/Barcode per cabang aktif.
- **Multi-Satuan & Edit Keranjang:**
  - Saat memilih produk, muncul pilihan satuan (mis. Tablet, Strip, Box) beserta variasi harga jika tersedia.
  - Lebar panel keranjang di layar desktop bisa ditarik (*resizable*) dan di-reset dengan *double-click*.
  - Kasir dapat mengubah kuantitas maupun harga item langsung di keranjang.
- **Obat Racikan (*Compounded Prescriptions*):**
  - Modal khusus untuk meracik resep (Puyer, Kapsul, Salep, dll.): isi nama racikan, tipe kemasan, jumlah bungkus/qty, aturan pakai (*dose rule*), biaya jasa racik (*service fee*), dan daftar bahan obat penyusun dengan pengecekan stok otomatis.
- **Rekomendasi Obat Cerdas:**
  - Jika produk yang diklik stoknya **0 (Habis)**, muncul popup rekomendasi **Obat Substitusi** agar transaksi tidak batal.
  - Pada item di keranjang, tersedia tombol rekomendasi dengan 3 tab: **Up-Selling**, **Link-Selling**, dan **Substitusi**.
- **Pelanggan & Metode Pembayaran:**
  - Pencarian pelanggan (atau *Umum*).
  - Metode pembayaran: **CASH (Tunai)** dengan kalkulasi kembalian instan, **Non-Tunai (QRIS/Transfer/Debit)**, dan **HUTANG (Tempo)** *(wajib memilih data pelanggan, otomatis masuk ke menu Hutang & Piutang)*.
- **Cetak Struk Thermal (58mm):** Mencetak struk lengkap berisi kop cabang, nomor transaksi (`#SAL-...`), kasir, pelanggan, daftar obat/racikan & batch, total, bayar, dan kembalian.

### 5.2 Retur Penjualan (`/dashboard/sales/returns`)
Mengelola pengembalian barang dari konsumen beserta pengembalian dana (*refund*) dan pemulihan stok.
- **Riwayat Retur:** Tabel daftar retur dengan pencarian (ID Retur, ID Transaksi, Alasan, Kasir, Cabang), pagination, dan modal detail item yang diretur.
- **Buat Retur Baru:**
  - Cari transaksi berdasarkan **ID Penjualan**.
  - Validasi otomatis menolak transaksi berstatus `CANCELLED` dan menghitung sisa kuantitas yang masih boleh diretur (jika sebelumnya pernah retur sebagian).
  - Masukkan jumlah retur per item dan **Alasan Retur** (wajib) → total nominal refund dihitung otomatis dan stok otomatis dikembalikan.

---

## 📦 6. Menu Inventory

### 6.1 Stok Barang (`/dashboard/inventory`)
Monitoring stok aktif per cabang hingga tingkat nomor batch.
- **Filter & Pencarian:** Pilih cabang, cari nama/SKU, dan filter cepat: `Semua`, `Stok Menipis (< 10)`, atau `Expired / Segera Exp`.
- **Konversi Multi-Satuan Otomatis:** Menampilkan stok dasar sekaligus pecahan satuannya (contoh: `125` → `1 Box, 2 Strip, 5 Tablet`).
- **Detail Batch (Expandable Row):** Klik panah pada baris produk untuk melihat daftar **Nomor Batch**, **Tanggal Kadaluarsa**, **Stok Batch**, **Harga Beli**, **Margin (%)**, dan badge status (`AMAN`, `SEGERA EXP` < 3 bulan, `EXPIRED`).
- **Penyesuaian Stok Manual:** Tombol **Sesuaikan** *(khusus Owner/Admin/Staff)* untuk mencatat mutasi `IN`, `OUT`, atau `ADJUSTMENT` dengan nomor batch, exp date, referensi, dan catatan.

### 6.2 Status Batch & Kadaluarsa / Stock Digital (`/dashboard/reports/digital-stock`)
Menu ini dapat diakses dari **Inventory → Status Batch & Kadaluarsa** maupun **Laporan → Stock Digital**, terdiri dari 2 tab utama:
1. **Tab Status Batch & Kadaluarsa:**
   - Menampilkan seluruh batch obat per cabang atau gabungan semua cabang.
   - Kartu ringkasan jumlah batch: Aman, Segera Expired (< 3 bulan), Expired (masih ada stok), dan Total Unit.
   - Filter status (`ALL`, `SAFE`, `NEAR_EXP`, `EXPIRED`), pencarian nama/SKU/batch, dan toggle **"Hanya Stok > 0"**.
   - Dilengkapi tombol **Ekspor Excel (.xls)** dan **Cetak Laporan**.
2. **Tab Kartu Stok Digital:**
   - Pilih **Cabang** dan **Produk** untuk melihat riwayat kartu stok kronologis layaknya buku besar stok fisik (Tanggal, Masuk, Keluar, **Saldo Sisa Berjalan**, Batch, Referensi, dan Catatan).

### 6.3 Stock Opname (`/dashboard/inventory/opname`)
Audit pencocokan stok fisik di rak dengan stok di sistem per nomor batch.
- **Riwayat Sesi Opname:** Daftar sesi opname per cabang beserta status (`DRAFT` / `FINALIZED`), tanggal, dan petugas.
- **2 Mode Opname:**
  - **Full Opname:** Memuat otomatis seluruh batch aktif di cabang tersebut.
  - **Partial Opname:** Hanya mengaudit obat/batch tertentu dengan fitur pencarian *autocomplete* nama/SKU/batch.
- **Workbench Opname:** Input kuantitas fisik aktual & alasan selisih untuk setiap batch, melihat perhitungan selisih otomatis (kurang/lebih), **Simpan Draft**, **Cetak Lembar Kerja (Worksheet)** untuk hitungan manual di rak, dan **Finalisasi** untuk memperbarui saldo stok sistem secara *real-time*.

### 6.4 Transfer Stok (`/dashboard/inventory/transfer`)
Pemindahan stok antar cabang (misalnya dari Gudang Pusat ke Cabang Retail) secara atomik.
- **Tab Buat Transfer Baru:** Pilih **Cabang Asal** & **Cabang Tujuan**, cari produk yang memiliki stok > 0, pilih **Nomor Batch spesifik** (otomatis memvalidasi agar qty tidak melebihi stok batch tersebut), tambahkan beberapa item ke daftar, isi catatan, lalu proses transfer.
- **Tab Riwayat Transfer:** Melihat daftar perpindahan stok antar cabang, petugas, status, dan detail item serta batch yang dipindahkan.

### 6.5 Riwayat Mutasi (`/dashboard/inventory/movements`)
Log audit kronologis untuk melacak setiap perubahan stok di cabang.
- Menampilkan waktu kejadian, produk & SKU, tipe mutasi (`IN` masuk, `OUT` keluar, `ADJUSTMENT` penyesuaian), kuantitas (+/-), informasi Batch & Exp Date, Nomor Referensi (Faktur/Penjualan/Transfer), serta catatan.
- Mendukung filter cabang dan pencarian by produk, SKU, atau nomor referensi.

---

## 🛍️ 7. Menu Pembelian (Purchasing)

### 7.1 Riwayat Pembelian (`/dashboard/purchasing`)
Pusat pengelolaan pengadaan barang dan Surat Pesanan (PO) ke PBF/Supplier.
- **Daftar Pembelian:** Pencarian nomor invoice, ID SP/PO, supplier, atau cabang; filter per cabang; klik baris untuk membuka detail pembelian.
- **Rekomendasi Otomatis (Auto-PO / Auto-Reorder):**
  - Menganalisis kecepatan penjualan harian (*Sales Velocity*) dan batas *Reorder Point (ROP)*.
  - Mengelompokkan obat yang perlu dipesan ulang secara otomatis berdasarkan **Supplier PBF**.
  - Pengguna dapat langsung mengedit **Jumlah Disarankan** dan **Estimasi Harga Beli** di tabel modal, lalu klik **Generate Draf PO** untuk membuat draf Surat Pesanan sekaligus.

### 7.2 Input Pembelian Baru (`/dashboard/purchasing/new`)
Formulir pencatatan faktur pembelian langsung atau pembuatan PO manual.
- **Header Pembelian:** Pilih Supplier, Cabang, Tanggal, Nomor Invoice/Faktur, Status (`RECEIVED` / `DRAFT`), Metode Pembayaran (`CASH`, `TRANSFER`, `HUTANG`), Diskon Faktur (% atau Rp), dan Catatan.
- **Item Pembelian:** Pencarian produk (menampilkan label Global/Cabang, SKU, harga beli standar, satuan dasar), Qty, Harga Beli Satuan, Diskon per item (% atau Rp), **Nomor Batch** (wajib), dan **Expired Date** (wajib).
- **Deteksi Fluktuasi Harga Beli Otomatis:** Saat memilih obat, sistem otomatis menarik harga pembelian terakhir dan menampilkan indikator perbandingan (**📈 Naik**, **📉 Turun**, atau **Stabil** dalam Rupiah dan Persen).

### 7.3 Detail Pembelian (`/dashboard/purchasing/:id`)
Halaman rincian untuk setiap transaksi pembelian / PO.
- Menampilkan informasi Supplier, Cabang, Tanggal, Status, rincian item, diskon, dan total tagihan.
- **Cetak Surat Pesanan (SP) Formal Apoteker:** Menghasilkan dokumen cetak format A4 standar apotek lengkap dengan Kop Cabang, kolom SIA/SIPA, Nomor SP otomatis (`SP/YYYY/XXXX`), tabel obat, dan blok tanda tangan Apoteker Pengelola Apotek (APA).
- **Terima Barang (*Goods Receipt*):** Khusus untuk PO berstatus `DRAFT`, tombol ini membuka modal penerimaan fisik untuk menginput Nomor Faktur resmi PBF, Metode Pembayaran, penyesuaian qty/diskon aktual, serta **Nomor Batch & Expired Date** → otomatis mengubah status ke `RECEIVED`, menambah stok cabang, dan membuat catatan Hutang jika metode pembayaran `HUTANG`.

---

## 🗄️ 8. Menu Master Data

### 8.1 Cabang (`/dashboard/master/branches`)
- CRUD (Tambah, Edit, Hapus, Cari) cabang/outlet apotek.
- Mendukung 2 tipe lokasi: **`RETAIL`** (Outlet Apotek) dan **`WAREHOUSE`** (Gudang Penyimpanan).
- Menyimpan nama cabang, alamat, nomor telepon, dan status Aktif/Non-aktif (dibatasi sesuai kuota paket langganan).

### 8.2 Kategori (`/dashboard/master/categories`)
- CRUD pengelompokan produk (misalnya: *Obat Bebas, Obat Keras, Obat Bebas Terbatas, Suplemen & Vitamin, Alat Kesehatan*) beserta deskripsinya.

### 8.3 Produk (`/dashboard/master/products`)
Pusat katalog obat dan alat kesehatan.
- **Informasi Produk:** Nama, SKU, Barcode, Kategori, Cakupan Cabang (Global atau khusus Cabang tertentu), Harga Beli dasar, dan status Aktif/Non-aktif (dengan filter *checkbox* **"Tampilkan Produk Non-aktif"**).
- **Sistem Multi-Satuan (UoM):** Setiap produk memiliki 1 **Satuan Dasar (*Base Unit*)** (konversi = 1, mis. Tablet) dan dapat ditambahkan satuan lebih besar (mis. 1 Strip = 10 Tablet, 1 Box = 100 Tablet) masing-masing dengan harga jualnya.
- **Multi-Harga per Satuan (`additionalPrices`):** Mendukung harga tambahan berlabel per satuan (mis. Harga Grosir, Harga Resep, Harga Member).
- **Stok Awal Opsional:** Saat menambah produk baru, bisa langsung menginput stok awal dan harga beli awal ke cabang tertentu.
- **Import Produk Massal (*Bulk Import*):** Modal impor banyak produk sekaligus dari file/data teks ke cabang pilihan.

### 8.4 Rekomendasi Obat (`/dashboard/master/product-relations`)
Mengatur relasi produk pintar yang akan muncul otomatis sebagai saran di layar **POS Kasir**.
- **3 Jenis Relasi:**
  1. **Substitusi Obat (`SUBSTITUTION`):** Obat pengganti dengan zat aktif/khasiat serupa saat stok produk utama habis.
  2. **Up-Selling (`UP_SELLING`):** Alternatif produk dengan kualitas/kemasan/margin lebih tinggi.
  3. **Link-Selling (`LINK_SELLING`):** Produk pelengkap yang cocok ditawarkan bersama (mis. obat batuk + vitamin/permen pelega tenggorokan).
- Mendukung filter per jenis relasi, pencarian obat/catatan, penambahan relasi baru, dan penghapusan relasi.

### 8.5 Supplier (`/dashboard/master/suppliers`)
- CRUD data distributor / Pedagang Besar Farmasi (PBF): Nama Supplier, Alamat, No. Telepon, Email, Nama PIC (Sales/Kontak), dan Status Aktif.

### 8.6 Pelanggan (`/dashboard/master/customers`)
Terdiri dari 2 tab utama:
1. **Tab Master Pelanggan:** CRUD data pelanggan (Nama, No. Telepon/WA, Alamat, Email, Status Aktif) untuk kebutuhan transaksi POS, Piutang, dan riwayat belanja.
2. **Tab Peringkat & Rekap THR Pelanggan (Loyalitas):**
   - Peringkat pelanggan setia berdasarkan **Total Belanja** atau **Frekuensi Transaksi**.
   - 4 Kartu ringkasan: Total Belanja Pelanggan, Pelanggan Aktif, Top Spender, dan Pelanggan Paling Sering Belanja.
   - Preset periode waktu cepat (**1 Tahun Terakhir**, **Tahun Ini**, **6 Bulan**, **Semua Waktu**, atau **Custom**) & filter cabang.
   - Tombol kirim pesan ucapan langsung ke **WhatsApp** pelanggan, **Ekspor Excel/CSV**, dan **Cetak Rekap THR**.

### 8.7 Pengguna (`/dashboard/master/users`)
- CRUD akun staf apotek (Username, Nama Lengkap, Email, Password, Role: `ADMIN`, `OWNER`, `STAFF`, `CASHIER`/`KASIR`, dan penugasan ke Cabang tertentu).
- Saat mengedit pengguna, kolom password dapat dikosongkan jika tidak ingin mengubah password. Jumlah user dibatasi sesuai kuota paket langganan.

---

## 📈 9. Menu Laporan & Keuangan

### 9.1 Ringkasan Laporan (`/dashboard/reports`)
Pusat analitik penjualan dan performa bisnis dengan 3 tab:
1. **Tab Penjualan:**
   - Filter berdasarkan rentang tanggal, cabang, status transaksi, dan pencarian.
   - Ringkasan metrik, grafik visual interaktif (Area/Bar/Pie Chart), dan tabel riwayat transaksi penjualan.
   - Klik transaksi untuk membuka **Detail Penjualan** (daftar item, batch, HPP, subtotal) dan mencetak ulang struk.
2. **Tab Konsolidasi & Komparasi Cabang:**
   - Membandingkan performa seluruh cabang secara berdampingan: Penjualan Kotor, Retur/Refund, Penjualan Bersih, HPP, Laba Kotor, Biaya Operasional, Hutang/Piutang, Laba Bersih, dan Jumlah Transaksi.
   - Modal *breakdown* detail per item produk, retur, beban, dan hutang/piutang untuk cabang tertentu maupun gabungan konsolidasi.
3. **Tab Loyalitas / Rekap THR Pelanggan:** Akses langsung ke laporan peringkat belanja pelanggan (sama dengan tab loyalitas di Master Pelanggan).

### 9.2 Laporan Modal (`/dashboard/reports/capital`)
Menghitung valuasi aset persediaan obat di apotek secara akurat berdasarkan harga beli aktual per batch.
- **Filter Cabang & Pencarian** by nama produk atau SKU.
- **Kartu Metrik Aset:** Total Nilai Modal Stok, Potensi Nilai Jual (Revenue), Estimasi Profit Aset, Rata-rata Margin (%), Total Unit Stok, dan Jumlah SKU Aktif.
- **Rincian Batch (Expandable):** Klik baris produk untuk melihat nilai modal per nomor batch.
- Dilengkapi tombol **Ekspor Excel (.xls)** dan **Cetak Laporan**.

### 9.3 Stock Digital (`/dashboard/reports/digital-stock`)
Menuju halaman yang sama dengan **Inventory → Status Batch & Kadaluarsa** (monitoring batch kadaluarsa + Kartu Stok Digital).

### 9.4 Shift Kasir (`/dashboard/reports/shifts`)
Audit serah terima laci uang kasir untuk mencegah kebocoran kas.
- Filter berdasarkan **Cabang**, **Kasir/Operator**, dan **Status Shift** (`OPEN` / `CLOSED`).
- Menampilkan waktu buka/tutup, Modal Awal, Total Penjualan (rincian Tunai & Non-Tunai), Ekspektasi Kas, Kas Fisik Aktual, dan indikator **Selisih Kas**.
- Tombol **Cetak Ulang Struk Ringkasan Shift (Thermal 58mm)**.

### 9.5 Biaya Operasional (`/dashboard/finance/expenses`)
Pencatatan seluruh pengeluaran non-stok agar perhitungan Laba Bersih akurat.
- **2 Klasifikasi Pengeluaran dengan Kontrol Role:**
  - **Harian (Kas Kecil):** `ATK`, `KONSUMSI` (Galon/Kopi), `KURIR`, `KEBERSIHAN`, `KERUSAKAN` (susut kecil), `LAIN_HARIAN`. *(Dapat dilihat dan diinput oleh Staff/Kasir).*
  - **Operasional Utama:** `GAJI` (Gaji & Bonus), `LISTRIK_AIR` (Listrik/Air/Internet), `SEWA`, `MARKETING`, `PAJAK_LEGAL` (Pajak & SIA), `LAIN_OPERASIONAL`. *(Hanya dapat dilihat dan dikelola oleh Owner/Admin; otomatis disembunyikan untuk Staff/Kasir).*
- Filter per cabang, filter tab klasifikasi, tambah pengeluaran baru, dan hapus catatan.

### 9.6 Laba Rugi & Neraca (`/dashboard/reports/profit-loss`)
Laporan keuangan komprehensif dengan perhitungan HPP riil berbasis batch FEFO.
- **Filter:** Rentang tanggal (default: awal bulan berjalan s.d. hari ini) dan Cabang (atau konsolidasi semua cabang).
- **2 Mode Tampilan:**
  1. **Mode Interaktif:** Kartu KPI (Penjualan Kotor, Retur, Omset Bersih, HPP, Laba Kotor, Biaya Operasional, Laba Bersih), tab rincian **Laba Kotor per Item Obat** (bisa dicari & dipaginasi) dan tab **Rincian Beban & Hutang/Piutang**.
  2. **Mode Dokumen Standar Akuntansi (Format Accurate):** Menyajikan preview dan cetak A4 multi-halaman profesional:
     - **Halaman 1 — Cover Laporan Keuangan:** Nama Perusahaan, Periode, dan blok persetujuan Direktur (nama perusahaan, nama direktur, dan jabatan dapat dikustomisasi).
     - **Halaman 2 — Neraca (Standar):** Aktiva Lancar (Kas & Bank, Piutang Dagang per pelanggan, Persediaan Obat) vs Kewajiban (Hutang Dagang per supplier) & Ekuitas (Modal + Laba Berjalan).
     - **Halaman 3 — Laporan Laba Rugi Standar.**
- **Pengaturan Modal (Capital Mode):** Dapat memilih perhitungan modal otomatis dari kulakan/persediaan (`AUTO_STOCK`) atau memasukkan nilai modal disetor secara manual (`MANUAL`) yang tersimpan ke database.

---

## 💳 10. Menu Hutang & Piutang (`/dashboard/debts`)

Mengelola tagihan tempo baik kepada Supplier PBF maupun dari Pelanggan.
- **2 Tab Utama:**
  - **Piutang Penjualan (`HUTANG_PENJUALAN`):** Tagihan pelanggan yang bertransaksi tempo di POS Kasir.
  - **Hutang Pembelian (`HUTANG_PEMBELIAN`):** Tagihan pembelian obat tempo dari Supplier PBF.
- **Filter & Pencarian:** Filter per cabang, status pelunasan, dan pencarian nama pihak, nomor referensi/faktur, atau catatan.
- **Catat Hutang/Piutang Manual:** Menambah tagihan baru di luar transaksi POS/Pembelian (berguna untuk input saldo hutang/piutang awal saat migrasi).
- **Pelunasan / Pembayaran Cicilan:** Mencatat pembayaran sebagian atau lunas (pilih metode bayar & catatan), melihat riwayat cicilan per tagihan, dan **Cetak Bukti Pembayaran**.
- **Adjustment Tagihan:** Mengoreksi total nominal tagihan (dengan validasi tidak boleh lebih kecil dari nominal yang sudah dibayar), tanggal jatuh tempo, nama pihak, nomor referensi, dan catatan penyesuaian.

---

## 🧰 11. Menu Utilitas, Pengaturan & Bantuan

### 11.1 Kalkulator Dosis (`/dashboard/dosage-calculator`)
Alat bantu klinis cepat bagi apoteker/asisten apoteker saat melayani resep anak maupun sediaan cair.
- **Tab 1 — Dosis Pediatrik (Rumus Klasik):**
  - Input: Dosis Dewasa Standar (mg), Umur (Tahun/Bulan), Berat Badan (Kg/Lbs), Tinggi Badan (cm).
  - Menghitung otomatis dengan 5 rumus farmasi:
    - **Rumus Young** (anak usia 1–12 tahun)
    - **Rumus Dilling** (anak usia ≥ 12 tahun)
    - **Rumus Fried** (bayi < 1 tahun)
    - **Rumus Clark** (berdasarkan berat badan)
    - **Rumus BSA / Mosteller** (luas permukaan tubuh dari tinggi & berat badan)
- **Tab 2 — Dosis Berat Badan & Sediaan Cair:**
  - Input: Berat Badan, Dosis per Kg (`mg/kg/hari` atau `mg/kg/dosis`), Frekuensi minum per hari, serta Kekuatan & Volume Sediaan Sirup (mis. `125 mg / 5 mL`).
  - Menghasilkan **Total Dosis Harian (mg)**, **Dosis Sekali Minum (mg)**, dan **Takaran Volume Sirup per Minum (mL)**.

### 11.2 Pengaturan (`/dashboard/settings`)
Terdiri dari 4 tab konfigurasi:
- **Umum (Branding Apotek):** Nama Apotek, Email Bisnis, No. Telepon, NPWP, dan Alamat lengkap (otomatis digunakan pada kop struk dan laporan keuangan).
- **Profil Saya:** Mengubah Nama Lengkap, Email, dan No. HP akun yang sedang login.
- **Keamanan:** Formulir ganti password (Password Saat Ini, Password Baru, Konfirmasi Password Baru).
- **Notifikasi:** Pengaturan preferensi notifikasi aplikasi.

### 11.3 Pusat Bantuan (`/dashboard/help`)
Panduan SOP operasional mandiri di dalam aplikasi.
- **8 Bab Panduan Interaktif:** Hak Akses, Setup Awal Apotek, Master Data (Aturan Base Unit/UoM), Pengadaan & Auto-Reorder, Stok Kontrol & FEFO, Kasir POS & Shift, Analisis & Laba Rugi, serta Troubleshooting Umum.
- Dilengkapi pencarian topik, tombol **Cetak Panduan Fisik (SOP)** dengan kop cetak resmi, dan tombol darurat **Hubungi Admin via WhatsApp**.

---

## 🔄 12. Ringkasan Alur Operasional Harian (Cheat Sheet)

```text
1. Setup Awal (Sekali)
   Pengaturan Identitas Apotek → Master Cabang → Kategori → Supplier → Produk (Base Unit + Multi-Satuan) → Pengguna

2. Pengadaan & Stok Masuk
   Pembelian (Input Baru / Auto-PO) → Cetak Surat Pesanan → Terima Barang (Wajib Batch & Exp Date) → Stok Masuk (+ Hutang jika Tempo)

3. Penjualan Harian (Kasir)
   POS Kasir → Buka Shift (Modal Awal) → Scan/Cari Obat (atau Buat Racikan) → Bayar (FEFO Otomatis) → Cetak Struk 58mm → Tutup Shift

4. Kontrol Stok & Retur
   Pantau Dashboard & Stock Digital (Expired/Kartu Stok) → Transfer Stok Antar Cabang → Stock Opname Berkala → Retur Penjualan jika ada pengembalian

5. Keuangan & Evaluasi (Owner)
   Catat Biaya Operasional → Kelola Pelunasan Hutang/Piutang → Cek Ringkasan Laporan, Laporan Modal, Shift Kasir, & Laba Rugi / Neraca
```
