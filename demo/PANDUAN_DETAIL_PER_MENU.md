# 📖 Panduan Detail Field & Fungsi Per Menu — Aplikasi Grapi (G-Apotek)

Dokumen ini menjelaskan **setiap kolom, isian form, filter, dan tombol** di seluruh menu aplikasi **Grapi (G-Apotek)** dengan bahasa yang mudah dipahami untuk bahan penjelasan saat presentasi maupun pelatihan klien apotek.

---

## 1. Dashboard (`/dashboard`)
Halaman ringkasan kondisi apotek secara *real-time* begitu pengguna berhasil login.

- **Kartu Ringkasan (KPI Cards):** Menampilkan metrik utama seperti **Total Penjualan Hari Ini / Bulan Ini**, **Jumlah Transaksi**, **Total Produk Aktif**, serta **Peringatan Stok Menipis & Obat Mendekati Kedaluwarsa**.
- **Grafik Tren Penjualan:** Visualisasi pergerakan omzet harian/bulanan agar owner langsung melihat hari paling ramai atau penurunan penjualan.
- **Daftar Peringatan Cepat (Alerts):** Menampilkan obat dengan stok di bawah batas minimum dan batch yang mendekati tanggal *expired* (ED) agar bisa langsung ditindaklanjuti.

---

## 2. Menu Penjualan

### 2.1 POS Kasir (`/dashboard/pos`)
Layar utama transaksi penjualan harian untuk kasir/owner.

**A. Panel Kiri — Pencarian & Katalog Produk:**
- **Pilih Cabang:** Menentukan stok cabang mana yang sedang dipakai bertransaksi (otomatis terkunci sesuai cabang untuk akun Kasir).
- **Kolom Pencarian / Scan Barcode:** Ketik nama obat, SKU, atau tembak *barcode* kemasan (misal `899...`) untuk langsung memasukkan obat ke keranjang.
- **Mode Obat Racikan:** Tombol/tab khusus untuk meracik beberapa obat menjadi 1 resep (misal Puyer, Kapsul, Salep, Sirup) lengkap dengan isian **Nama Racikan**, **Aturan Pakai**, **Jenis Kemasan**, **Komposisi Bahan**, dan **Biaya Tuslah/Jasa Racik**.
- **Rekomendasi Obat (Cross-Selling):** Muncul otomatis saat obat tertentu masuk keranjang (misal saat input *Paracetamol*, sistem menyarankan *Vitamin C*) untuk membantu kasir meningkatkan nilai transaksi.

**B. Panel Kanan — Keranjang & Pembayaran:**
- **Pelanggan:** Pilih nama pelanggan terdaftar (untuk pencatatan riwayat/loyalitas & transaksi tempo/piutang) atau biarkan *Pelanggan Umum*.
- **Daftar Item Keranjang:**
  - **Satuan Jual:** Pilih apakah pelanggan membeli per **Tablet, Strip, atau Box**; harga dan konversi pemotongan stok menyesuaikan otomatis.
  - **Variasi Harga (jika ada):** Memilih harga khusus seperti *Umum, Medis, Grosir, atau BPJS*.
  - **Kuantitas (+/-):** Jumlah yang dibeli.
- **Metode Pembayaran:** Pilihan **Tunai (CASH)**, **QRIS**, **Transfer**, atau **Hutang/Tempo (DEBT)** (otomatis mencatat Piutang Pelanggan di menu Hutang & Piutang).
- **Uang Diterima & Kembalian:** Menghitung kembalian otomatis untuk pembayaran tunai.
- **Buka / Tutup Shift Kasir:**
  - **Modal Awal Shift:** Uang kembalian awal di laci kasir saat mulai jaga.
  - **Uang Fisik Tutup Shift:** Total uang tunai aktual di laci saat selesai jaga; sistem langsung menghitung **Selisih Kas (Lebih/Kurang)**.
- **Cetak Struk Thermal 58mm:** Mencetak nota belanja otomatis lengkap dengan nama, alamat, dan nomor telepon apotek.

---

### 2.2 Retur Penjualan (`/dashboard/sales/returns`)
Digunakan jika pelanggan mengembalikan obat yang sudah dibeli.

- **Cari Transaksi / No. Struk:** Mencari nota penjualan yang akan diretur.
- **Daftar Item Nota:** Menampilkan obat yang dibeli beserta batas maksimal kuantitas yang boleh diretur (mencegah retur melebihi jumlah beli).
- **Jumlah Retur:** Kuantitas obat yang dikembalikan.
- **Alasan Retur:** Keterangan penyebab pengembalian (misal *salah dosis, alergi, ganti obat*).
- **Dampak Otomatis:** Stok batch otomatis kembali bertambah dan nilai *refund* otomatis mengurangi omzet bersih di Laporan Laba Rugi.

---

## 3. Menu Inventory (Stok & Gudang)

### 3.1 Stok Barang (`/dashboard/inventory`)
Memantau seluruh stok obat per cabang beserta rincian batch-nya.

**A. Tabel Utama Stok:**
- **SKU & Nama Produk:** Identitas obat.
- **Stok Total:** Total seluruh stok yang tersedia dalam satuan dasar (misal total tablet).
- **Kemasan (Pecahan):** Konversi tampilan stok ke satuan besar agar mudah dibaca (misal `3 Box 5 Strip 0 Tablet`).
- **Harga Jual:** Harga jual satuan dasar.
- **Expand Baris (Rincian Batch FEFO):** Menampilkan tabel anak berisi **Batch Number**, **Expired Date**, **Stok per Batch**, **Harga Beli Batch**, **Margin**, dan **Status Kadaluarsa**.

**B. Modal Penyesuaian / Mutasi Stok Manual:**
- **Produk:** Obat yang stoknya ingin ditambah/dikurangi.
- **Tipe Mutasi:** Pilih jenis penyesuaian (misal *Stok Masuk / Penyesuaian Tambah* atau *Stok Keluar / Rusak / Expired*).
- **Kuantitas:** Jumlah perubahan dalam satuan dasar.
- **Nomor Batch (Opsional):** Kode batch obat.
- **Tanggal Expired (Opsional):** Tanggal kedaluwarsa batch tersebut.
- **No. Referensi & Catatan (Opsional):** Nomor dokumen pendukung dan alasan penyesuaian (misal *"Obat pecah di rak"*).

---

### 3.2 Status Batch & Kadaluarsa / Stock Digital (`/dashboard/reports/digital-stock`)
Fokus mengawasi masa kedaluwarsa obat (FEFO) dan kartu stok digital.

**A. Tab Status Batch & Kadaluarsa:**
- **Filter Cabang & Status:** Menyaring seluruh batch, batch **Aman**, **Mendekati ED** (kuning/oranye), atau **Sudah Expired** (merah).
- **Kolom Tabel:** **SKU**, **Nama Produk**, **Cabang**, **Nomor Batch**, **Expired Date**, **Stok Digital**, dan **Status Kadaluarsa**.

**B. Tab Kartu Stok Digital:**
- **Pilih Barang / Obat:** Memilih 1 produk untuk melihat buku riwayat keluar-masuknya.
- **Kolom Kartu Stok:** **No.**, **Tanggal**, **Masuk**, **Keluar**, **Sisa**, dan **Keterangan** (persis seperti kartu stok fisik apotek, tapi otomatis).

---

### 3.3 Stock Opname (`/dashboard/inventory/opname`)
Audit fisik stok di rak dibandingkan dengan stok di sistem.

- **Pilih Cabang & Buat Sesi Opname:** Memulai sesi pengecekan fisik (misal *"Stock Opname Akhir Bulan"*).
- **Stok Sistem vs Stok Fisik:** Petugas menginput jumlah obat yang benar-benar ada di rak; sistem langsung menghitung **Selisih (+/-)**.
- **Catatan Sesi Rekonsiliasi:** Keterangan hasil audit (misal penyebab selisih).
- **Finalisasi / Rekonsiliasi:** Menyetujui hasil opname sehingga stok sistem otomatis disamakan dengan stok fisik secara tercatat.

---

### 3.4 Transfer Stok (`/dashboard/inventory/transfer`)
Pemindahan stok antar cabang atau dari gudang ke apotek secara atomik.

- **Cabang Pengirim (Asal):** Cabang/gudang yang mengeluarkan barang.
- **Cabang Penerima (Tujuan):** Cabang tujuan yang menerima barang.
- **Catatan Transfer (Opsional):** Keterangan pengiriman (misal *"Dropping rutin mingguan"*).
- **Cari Produk Obat & Pilih Batch/Expiry Date:** Memilih obat beserta **nomor batch spesifik** yang dikirim agar tanggal ED di cabang penerima tetap akurat.
- **Jumlah Transfer & Stok Tersedia:** Jumlah yang dikirim (divalidasi tidak boleh melebihi stok tersedia).
- **Riwayat Transfer:** Tabel daftar dokumen transfer berisi **ID/Ref Dokumen**, **Tanggal & Waktu**, **Pengirim**, **Penerima**, **Penanggung Jawab**, **Jumlah Item**, dan **Status**.

---

### 3.5 Riwayat Mutasi (`/dashboard/inventory/movements`)
Jejak audit (*audit trail*) seluruh pergerakan stok dari semua sumber (Penjualan POS, Pembelian PBF, Retur, Transfer, Stock Opname, dan Koreksi Manual).

- **Filter Cabang, Tipe Mutasi & Rentang Tanggal:** Memudahkan owner menelusuri kenapa stok suatu obat berkurang atau bertambah.

---

## 4. Menu Pembelian (Purchasing)

### 4.1 Riwayat Pembelian (`/dashboard/purchasing`)
Daftar semua faktur kulakan / PO ke Supplier PBF beserta statusnya (**DRAFT / ORDERED / RECEIVED**).
- Dari detail pembelian (`/dashboard/purchasing/:id`), apoteker dapat **Cetak Surat Pesanan (SP)** formal dan klik **Terima Barang** (menginput No. Faktur, No. Batch, dan Tanggal Expired saat barang datang dari PBF).

### 4.2 Input Pembelian Baru (`/dashboard/purchasing/new`)
Form pencatatan kulakan obat ke PBF (atau hasil klik **Rekomendasi Auto-Reorder**).

**A. Informasi Faktur (Header):**
- **Supplier:** Nama PBF tempat membeli obat.
- **Cabang Penerima:** Cabang/gudang tempat stok akan masuk.
- **Metode Pembayaran:** Pilih **CASH / TRANSFER** (lunas langsung) atau **HUTANG / TEMPO** (otomatis masuk ke daftar Hutang Supplier beserta tanggal jatuh tempo).
- **Tanggal & No. Invoice:** Tanggal pembelian dan nomor faktur resmi dari PBF.

**B. Daftar Item Belanja:**
- **Cari Obat / SKU:** Menambahkan obat yang dibeli.
- **Satuan Beli:** Bisa memilih satuan besar (misal **Box** atau **Strip**) — sistem otomatis mengonversi ke satuan dasar saat stok masuk.
- **Kuantitas, Harga Beli & Diskon:** Jumlah beli, harga modal per satuan beli, dan potongan diskon dari PBF.
- **Nomor Batch & Tanggal Expired:** Identitas batch obat yang diterima untuk kontrol FEFO.

---

## 5. Menu Master Data

### 5.1 Master Produk (`/dashboard/master/products`)
Pusat pengaturan katalog obat, harga modal, dan multi-satuan.

**A. Kolom Kiri — Identitas & Modal Produk:**
- **Nama Produk:** Nama lengkap obat beserta dosis/kekuatannya agar tidak tertukar (contoh: *Amoxicillin 500mg*).
- **SKU & Barcode:** **SKU** adalah kode internal unik toko untuk *tracking* stok, sedangkan **Barcode** adalah nomor barcode pabrikan di kemasan (biasanya awalan `899...` untuk produk Indonesia) untuk scan cepat di kasir.
- **Kategori:** Pengelompokan produk untuk laporan dan filter (misalnya *Obat Keras, Obat Bebas, Alkes, Vitamin*).
- **Cabang Pemilik Produk:** Menentukan apakah produk ini tersedia di cabang tertentu saja (misal *Cabang Utama*) atau berlaku untuk semua cabang apotek.
- **Harga Beli (HPP Acuan):** Harga modal per satuan terkecil/dasar (misal harga modal per 1 tablet/pcs). Angka ini harus sejajar dengan satuan yang dicentang **"Jadikan Satuan Dasar"** di sisi kanan agar perhitungan profit akurat.
- **Produk Aktif:** Penanda apakah produk boleh muncul di transaksi kasir dan pengadaan.
- **Alokasi Stok Awal (Opsional saat Tambah Baru):**
  - **Cabang Alokasi:** Cabang tempat stok awal dicatat.
  - **Jumlah Stok:** Jumlah stok awal yang sudah ada di rak (dalam satuan dasar).
  - **Harga Beli Dasar:** Harga modal untuk batch stok awal tersebut.

**B. Kolom Kanan — Daftar Satuan (Multi-Unit) & Harga Jual:**
- **Nama Satuan:** Nama kemasan jual (misal *Tablet, Strip, Box, Botol*). Bisa tambah lebih dari 1 satuan dalam 1 produk.
- **Harga Jual Utama:** Harga jual standar ke pelanggan umum untuk satuan tersebut.
- **Konversi ke Base:** Berapa banyak satuan dasar di dalam satuan ini (contoh: `Tablet = 1`, `Strip = 10`, `Box = 100`).
- **Jadikan Satuan Dasar:** Centang pada **satuan terkecil** (misal *Tablet*) sebagai acuan stok database dan HPP.
- **Variasi Harga Lainnya (Opsional):** Tambahan tier harga selain harga umum (contoh: *Harga Medis, Harga Grosir, Harga Klinik/Reseller*).

**C. Fitur Import Massal (CSV 14 Kolom):**
- **Pilih Cabang Alokasi & Paste Data CSV:** Memungkinkan import ratusan produk sekaligus dari Excel/CSV tanpa input satu per satu.

---

### 5.2 Master Cabang (`/dashboard/master/branches`)
Mengelola daftar lokasi apotek atau gudang pusat.

- **Nama Cabang:** Nama cabang yang tampil di struk & laporan (contoh: *Apotek Sehat Mandiri - Pusat*).
- **Tipe Cabang:** Pilih **RETAIL** (apotek yang melayani penjualan kasir) atau **WAREHOUSE** (gudang penyimpanan stok untuk distribusi ke cabang).
- **Alamat & Nomor Telepon:** Alamat dan kontak cabang yang tercetak di kop struk/dokumen.
- **Cabang Aktif:** Menentukan apakah cabang aktif beroperasi.

---

### 5.3 Master Kategori (`/dashboard/master/categories`)
Pengelompokan jenis obat untuk mempermudah pencarian dan analisis penjualan.

- **Nama Kategori:** Nama golongan produk (contoh: *Antibiotik, Analgesik, Vitamin & Suplemen, Alkes*).
- **Deskripsi (Opsional):** Penjelasan singkat isi kategori.

---

### 5.4 Rekomendasi Obat (`/dashboard/master/product-relations`)
Mengatur saran produk pendamping (*cross-selling*) atau alternatif (*upselling*) yang muncul otomatis di layar POS Kasir.

- **Produk Utama (Sumber):** Obat pemicu yang dimasukkan kasir ke keranjang (contoh: *Paracetamol 500mg*).
- **Tipe Relasi Rekomendasi:** Jenis saran, misal **Pendamping / Cross-Sell** (contoh: *Vitamin C*) atau **Alternatif / Substitusi** (jika stok utama habis).
- **Produk Rekomendasi (Tujuan):** Obat yang akan disarankan oleh sistem.
- **Catatan / Alasan Saran untuk Kasir (Opsional):** Pesan singkat yang dibaca kasir saat menawarkan ke pembeli (contoh: *"Tawarkan Vitamin C untuk bantu pemulihan demam"*).

---

### 5.5 Master Supplier (`/dashboard/master/suppliers`)
Data lengkap Pedagang Besar Farmasi (PBF) / distributor obat.

- **Nama Supplier:** Nama resmi PBF (contoh: *PT Kimia Farma Trading & Distribution*).
- **Telepon & Email:** Kontak resmi pemesanan (PO/SP).
- **PIC (Person In Charge):** Nama sales/kontak person PBF yang biasa dihubungi.
- **Alamat:** Alamat kantor/gudang PBF.
- **Supplier Aktif:** Penanda apakah PBF masih aktif digunakan untuk pembelian.

---

### 5.6 Master Pelanggan (`/dashboard/master/customers`)
Database pelanggan rutin, pasien tetap, atau klinik mitra.

- **Nama Lengkap:** Nama pelanggan atau instansi/klinik.
- **Telepon / WhatsApp & Email:** Kontak pelanggan (berguna untuk pengingat piutang atau promo loyalitas).
- **Alamat:** Alamat domisili pelanggan.
- **Pelanggan Aktif:** Penanda status aktif pelanggan di kasir.

---

### 5.7 Master Pengguna (`/dashboard/master/users`)
Pengaturan akun karyawan beserta pembagian hak akses (RBAC).

- **Username:** ID unik untuk login (tanpa spasi, contoh: `kasir_siti`).
- **Nama Lengkap & Email:** Identitas petugas yang tercatat di setiap nota dan log shift.
- **Password:** Kata sandi akun (owner dapat mereset password kasir/staff langsung dari sini).
- **Role (Peran):**
  - `OWNER / ADMIN`: Akses penuh seluruh cabang termasuk Laba Rugi, Neraca, dan Pengaturan.
  - `STAFF`: Fokus inventori, pembelian, stok FEFO, dan resep (tidak bisa lihat Laba Rugi & Modal).
  - `CASHIER`: Fokus layar POS Kasir, Retur, dan Shift (tidak bisa lihat laporan keuangan).
- **Cabang:** Mengikat user ke cabang penugasan tertentu.

---

## 6. Menu Laporan & Keuangan

### 6.1 Ringkasan Laporan (`/dashboard/reports`)
Pusat analisis penjualan harian, produk terlaris, komparasi cabang, dan loyalitas pelanggan.

- **Filter Cabang & Rentang Tanggal:** Menyaring seluruh grafik & angka sesuai periode dan cabang pilihan.
- **Ringkasan Omzet, Laba Kotor & Laba Bersih:** Klik kartu Laba Kotor / Laba Bersih untuk membuka **modal rincian HPP obat, retur, dan biaya operasional**.
- **Komparasi Cabang:** Tabel perbandingan performa omzet, HPP, beban, dan profit antar cabang dalam satu layar.
- **Loyalitas Pelanggan (Leaderboard):** Peringkat pelanggan dengan total belanja tertinggi untuk program promo atau pembagian THR.

---

### 6.2 Laporan Modal (`/dashboard/reports/capital`)
Menghitung total nilai aset persediaan (uang yang sedang tertanam di stok obat).

- **Kolom Tabel Utama:** **SKU**, **Nama Produk**, **Total Stok**, **Harga Beli Avg** (rata-rata modal), **Harga Jual**, **Total Modal** (aset tertanam), **Total Nilai Jual** (potensi omzet jika semua terjual), dan **Est. Profit**.
- **Expand Baris (Rincian Batch):** Menampilkan **Nomor Batch**, **Expired Date**, **Stok Batch**, **Harga Beli Batch**, dan **Total Nilai Modal** per batch.

---

### 6.3 Shift Kasir (`/dashboard/reports/shifts`)
Pengawasan setoran uang kasir di setiap pergantian shift.

- **Filter Cabang, Kasir/Operator & Status (`OPEN` / `CLOSED`):** Melihat shift yang sedang berjalan atau yang sudah tutup.
- **Informasi Kunci:** **Modal Awal**, **Total Penjualan Tunai Sistem**, **Uang Fisik Disetor Kasir**, dan **Selisih Kas** (langsung ditandai merah jika kurang).

---

### 6.4 Biaya Operasional (`/dashboard/finance/expenses`)
Pencatatan pengeluaran apotek di luar pembelian obat agar perhitungan Laba Bersih akurat.

- **Tanggal:** Tanggal terjadinya pengeluaran.
- **Klasifikasi (`HARIAN` / `OPERASIONAL`):** Membedakan biaya harian kecil (boleh diinput Staff) dan biaya operasional besar seperti gaji/sewa (khusus Owner).
- **Kategori:** Jenis beban (contoh: *GAJI, LISTRIK, SEWA, MARKETING, LAIN-LAIN*).
- **Cabang:** Cabang yang menanggung biaya tersebut.
- **Nominal & Keterangan:** Jumlah rupiah dan rincian penggunaan dana.

---

### 6.5 Laporan Laba Rugi & Neraca (`/dashboard/reports/profit-loss`)
Laporan keuangan standar akuntansi (PSAK) khusus untuk Owner.

- **Filter Cabang & Rentang Tanggal:** Menampilkan laporan gabungan (**Semua Cabang**) atau per cabang tertentu.
- **Pengaturan Modal Usaha & Kas (Neraca):**
  - **Otomatis Kulakan/Stok + Kas:** Menghitung modal usaha otomatis dari nilai persediaan + HPP terjual dikurangi hutang supplier.
  - **Input Manual Total Modal:** Owner dapat memasukkan angka modal disetor secara manual jika diinginkan.
- **4 Kartu Utama Keuangan:**
  1. **Jumlah Pendapatan:** Total penjualan bersih setelah dikurangi retur.
  2. **Laba Kotor (Gross Profit):** Pendapatan dikurangi **HPP (Modal Obat Terjual)** — dilengkapi tab **Rincian HPP per Produk**.
  3. **Jumlah Beban Operasi:** Total biaya operasional dari menu Biaya Operasional.
  4. **Laba(Rugi) Bersih:** `Laba Kotor − Beban Operasi` (Standar PSAK).
- **Posisi Neraca (Aktiva = Pasiva):** Menampilkan keseimbangan antara **Kas & Bank + Piutang + Persediaan** melawan **Hutang Supplier + Ekuitas (Modal + Laba)**.

---

## 7. Menu Hutang & Piutang (`/dashboard/debts`)
Mengelola tagihan tempo ke PBF (Hutang) maupun tagihan pelanggan/klinik (Piutang).

**A. Form Tambah Tagihan Manual (Selain Otomatis dari POS/Pembelian):**
- **Jenis Tagihan:** Pilih **Hutang Pembelian (ke Supplier/PBF)** atau **Piutang Penjualan (dari Pelanggan/Klinik)**.
- **Cabang & Tanggal Jatuh Tempo:** Lokasi cabang terkait dan batas tanggal pembayaran.
- **Nama Partner & No. Faktur/Referensi:** Nama PBF/pelanggan dan nomor faktur tagihan.
- **Total Nominal Tagihan & Sudah Dibayar / DP Awal:** Nilai total dan uang muka (jika ada).
- **Catatan / Keterangan:** Penjelasan tambahan tagihan.

**B. Fitur Pembayaran (Cicilan/Pelunasan) & Adjustment:**
- **Bayar / Cicil Tagihan:** Input **Nominal Pembayaran**, **Cara Pembayaran**, dan **Catatan Pelunasan**; status otomatis berubah `UNPAID → PARTIAL → PAID`.
- **Adjustment Tagihan:** Menyesuaikan nominal/jatuh tempo (misal ada retur faktur PBF) dengan kolom **Alasan Adjustment (Wajib)** sebagai jejak audit.

---

## 8. Kalkulator Dosis (`/dashboard/dosage-calculator`)
Alat bantu klinis cepat bagi Apoteker/TTK untuk menghitung dosis obat anak & dewasa tanpa risiko salah hitung.

- **Dosis Dewasa Standar (mg):** Acuan dosis dewasa (untuk rumus *Young / Dilling / Clark / Fried*).
- **Umur Pasien & Berat Badan (kg):** Data dasar pasien anak/dewasa.
- **Tinggi Badan (cm):** Digunakan jika menghitung berbasis **BSA (Body Surface Area)**.
- **Dosis Anjuran per Kg & Frekuensi Pemberian:** Untuk menghitung dosis harian dan dosis per sekali minum (`mg/kgBB/hari`).
- **Kandungan Obat (mg) per Volume (mL):** Mengonversi dosis miligram menjadi takaran sendok/mL sirup (contoh: `120 mg / 5 mL`) agar apoteker bisa langsung menuliskan aturan pakai di etiket.

---

## 9. Pengaturan (`/dashboard/settings`)
Pusat konfigurasi identitas apotek dan keamanan akun Owner.

- **Tab Profil Apotek:**
  - **Nama Apotek, Email Bisnis, Nomor Telepon, No. Pajak / NPWP, dan Alamat Lengkap:** Data ini otomatis tampil pada **kop struk kasir** dan **kop Surat Pesanan (SP) ke PBF**.
- **Tab Profil Akun:** Mengubah **Nama Lengkap**, **Email Akun**, dan **Nomor WhatsApp** pengguna yang sedang login.
- **Tab Keamanan (Ubah Password):** Input **Password Saat Ini**, **Password Baru**, dan **Konfirmasi Password Baru**.
- **Info Paket Langganan:** Menampilkan paket aktif, batas maksimal cabang & user, serta tanggal masa aktif langganan.
