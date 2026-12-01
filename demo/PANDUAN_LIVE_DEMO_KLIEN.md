# 🎯 Panduan Live Demo & Presentasi Klien — Grapi (G-Apotek)

**Target Klien:** Pemilik Apotek (1–2 Cabang / Skala Berkembang)  
**Total Durasi Ideal:** 20–25 Menit (5–7 menit Slide + 15 menit Live Demo + Tanya Jawab)

---

## ✅ 1. Checklist Persiapan (15 Menit Sebelum Presentasi)

### A. Isi / Reset Data Tenant Demo (`demo-farma`)
Jalankan script SQL seeder agar data **Apotek Sehat Mandiri** (2 cabang, 10 obat populer, batch FEFO, transaksi 2 minggu, biaya operasional, hutang/piutang) bersih dan siap tampil:

```bash
# Jika di VPS / Docker:
docker exec -i grapi-postgres psql -U postgres -d apotekdb < demo/seed_demo_tenant.sql

# Jika PostgreSQL lokal:
psql -U postgres -d apotekdb -f demo/seed_demo_tenant.sql
```

> Script ini **aman dijalankan berkali-kali** karena hanya membersihkan dan mengisi ulang data khusus tenant `demo-farma`, tidak menyentuh tenant lain.

### B. Akun Login Demo (Password semua akun: `demo1234`)

| Peran | Username | Password | Fungsi Saat Demo |
| :--- | :--- | :--- | :--- |
| **Owner / Pemilik** | `owner_demo` | `demo1234` | Demo utama: Dashboard, POS, FEFO, Auto-Reorder, Laba Rugi & Neraca |
| **Apoteker / Staff** | `apoteker_demo` | `demo1234` | Opsional: tunjukkan akses inventori tanpa menu Laba Rugi |
| **Kasir** | `kasir_demo` | `demo1234` | Demo akhir: tunjukkan tampilan kasir yang simpel & tidak bisa intip profit |

### C. Siapkan 2 Tab Browser
1. **Tab 1:** Buka file [pitch-deck-grapi.html](pitch-deck-grapi.html) langsung di Chrome/Edge → tekan **F** (Fullscreen) atau tombol `⛶ Fullscreen`.
2. **Tab 2:** Buka halaman login aplikasi Grapi (`/login`), siap login sebagai `owner_demo`.

---

## 🎤 2. Alur Presentasi & Live Demo (Step-by-Step)

### Tahap 1 — Pembukaan dengan Pitch Deck (5–7 Menit)
- Buka `pitch-deck-grapi.html` (navigasi pakai tombol panah `←` / `→` atau `Spasi`).
- **Slide 1–2 (Gali Masalah):** Tanyakan ringan ke klien: *"Di apotek Bapak/Ibu saat ini, yang paling sering bikin pusing biasanya cek obat mendekati expired, selisih kasir, atau rekap laba bersih bulanan?"*
- **Slide 3–7 (Solusi):** Sorot poin sesuai jawaban klien (jangan terlalu lama membaca teks; cukup tekankan inti per slide).
- **Slide 8 (Harga):** Tunjukkan paket **Pro Rp 300rb/bulan** (~Rp 10.000/hari — lebih murah dari segelas kopi, sudah dapat 2 cabang & 5 user).
- **Slide 9:** Ajak masuk ke Live Demo!

---

### Tahap 2 — Live Demo di Aplikasi (15 Menit)

#### 1. Dashboard Owner & Peringatan Dini (2 Menit)
- **Aksi:** Login sebagai `owner_demo` / `demo1234` → masuk **Dashboard**.
- **Yang Ditunjukkan:**
  - Grafik penjualan & ringkasan omzet harian/bulanan.
  - Peringatan stok menipis (`Sanmol Sirup Anak 60ml` & `Imboost Force Kaplet`).
- **Talking Point:** *"Begitu Bapak/Ibu buka HP atau laptop pagi hari, tanpa harus telepon kasir, langsung kelihatan omzet, obat yang stoknya mulai menipis, dan kondisi cabang."*

#### 2. Simulasi Kasir POS, Multi-Satuan & Cross-Selling (3 Menit)
- **Aksi:** Klik **Penjualan → POS Kasir**.
  1. Cari `Paracetamol 500mg Generik` → tunjukkan pilihan satuan (**Tablet / Strip / Box**). Pilih **1 Strip**.
  2. Tunjukkan kotak **Rekomendasi Obat** yang muncul otomatis (*"Saran tambah Vitamin C"*). Klik tambahkan `Enervon-C`.
  3. Klik **Bayar** → pilih **QRIS** atau **Tunai** → selesaikan transaksi & tunjukkan pratinjau **Struk Thermal 58mm**.
- **Talking Point:** *"Kasir tidak perlu kalkulator. Beli dari PBF per Box, dijual eceran per Tablet atau Strip, stok otomatis terkonversi dan batch yang paling cepat expired otomatis terpotong duluan (FEFO)."*

#### 3. Kontrol Stok FEFO & Anti-Expired (2 Menit)
- **Aksi:** Klik **Inventory → Status Batch & Kadaluarsa** (`/dashboard/reports/digital-stock`).
- **Yang Ditunjukkan:**
  - Batch `PCT-ED-DEKAT` (Paracetamol) dan `OBH-ED-45HARI` (OBH Combi) yang ditandai mendekati kedaluwarsa (~35–42 hari lagi).
- **Talking Point:** *"Ini fitur penyelamat margin apotek. Sebelum obat terlanjur expired dan rugi jutaan, sistem sudah memberi tanda jauh-jauh hari supaya bisa diprioritaskan jual atau diretur ke PBF."*

#### 4. Pengadaan Cerdas (Auto-Reorder) & Transfer Cabang (2 Menit)
- **Aksi:**
  1. Buka **Pembelian → Input Baru** atau tombol **Rekomendasi Reorder** → tunjukkan obat stok tipis (`Sanmol` & `Imboost`) yang sudah dikelompokkan per PBF.
  2. Buka **Inventory → Transfer Stok** → tunjukkan pengiriman stok dari **Cabang Pusat** ke **Cabang Timur**.
- **Talking Point:** *"Kalau Bapak/Ibu punya 2 cabang atau 1 apotek + 1 gudang, pindah stok tidak perlu catat manual di buku—cabang pengirim langsung berkurang, cabang penerima langsung bertambah."*

#### 5. Laporan Laba Rugi, Neraca & Komparasi Cabang — *WOW MOMENT* (4 Menit)
- **Aksi:**
  1. Klik **Laporan → Laba Rugi** (`/dashboard/reports/profit-loss`).
  2. Tunjukkan 4 kartu utama: **Jumlah Pendapatan**, **Laba Kotor (beserta HPP)**, **Beban Operasi**, dan **Laba Bersih (Standar PSAK)**.
  3. Klik **Rincian HPP →** untuk memperlihatkan profit per item obat!
  4. Ubah dropdown cabang dari **Semua Cabang** ke **Cabang Pusat** lalu **Cabang Timur** untuk menunjukkan filter per cabang secara instan.
  5. Buka **Laporan → Ringkasan Laporan** (Komparasi Cabang) & menu **Hutang & Piutang** (tunjukkan 1 Hutang PBF Enseval & 1 Piutang Klinik Harapan).
- **Talking Point:** *"Biasanya pemilik apotek baru tahu untung-rugi sebulan sekali itu pun nunggu rekap Excel. Di Grapi, detik ini kasir selesai transaksi, detik ini juga Laba Bersih dan Neraca langsung ter-update otomatis."*

#### 6. Bukti Keamanan Hak Akses / RBAC (2 Menit)
- **Aksi:** Klik **Logout** → Login sebagai `kasir_demo` / `demo1234`.
- **Yang Ditunjukkan:**
  - Sidebar jauh lebih bersih & fokus ke **POS Kasir**, **Retur**, dan **Shift**.
  - Menu **Laporan Laba Rugi**, **Modal**, dan **Pengaturan** hilang sepenuhnya.
- **Talking Point:** *"Jadi Bapak/Ibu tenang. Kasir cukup fokus melayani pembeli dengan cepat, sementara data sensitif seperti modal, HPP, dan laba bersih hanya bisa dilihat oleh Owner."*

---

## 💬 3. Jawaban Cepat Pertanyaan Umum Klien (FAQ Closing)

1. **"Kalau data obat kami sudah ada di Excel/aplikasi lama, ribet tidak pindahnya?"**
   > *"Tidak ribet Pak/Bu. Master obat bisa kami bantu import bertahap atau mulai dari obat fast-moving dulu, jadi apotek bisa langsung jalan dalam 1 hari tanpa mengganggu operasional."*

2. **"Apakah harus beli alat kasir mahal?"**
   > *"Tidak perlu. Grapi berbasis web/cloud—cukup pakai laptop/komputer atau tablet yang sudah ada, ditambah printer struk thermal 58mm standar (harga ~Rp 250–350 ribu) dan scanner barcode USB jika mau lebih cepat."*

3. **"Apakah data apotek saya aman dan tidak tercampur dengan apotek lain?"**
   > *"100% terisolasi per apotek (arsitektur multi-tenant). Setiap apotek punya Tenant ID sendiri, jadi data produk, stok, pelanggan, hingga laporan laba rugi sama sekali tidak bisa diakses apotek lain."*

4. **"Kalau saya mau coba dulu sebelum bayar bulanan, bisa?"**
   > *"Bisa banget! Kami sediakan **Free Trial 14 Hari** penuh. Besok juga bisa langsung kami buatkan akun apotek Bapak/Ibu supaya tim kasir dan apoteker bisa langsung coba."*

---

## 🎯 Penutup (Call to Action)
Akhiri presentasi dengan ajakan konkret yang ringan:
> *"Bagaimana Pak/Bu, apakah mau saya bantu daftarkan akun **Free Trial 14 Hari** untuk apotek Bapak/Ibu hari ini juga supaya bisa langsung dicoba bersama kasir?"*
