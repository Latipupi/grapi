-- ============================================================================
-- MIGRASI TIMEZONE DATABASE VPS: UTC (+00) -> Asia/Jakarta (WIB / +07)
-- ============================================================================
-- PENTING:
--   1. WAJIB BACKUP DULU sebelum menjalankan script ini:
--      docker exec grapi-postgres pg_dump -U postgres apotekdb > backup_sebelum_tz_$(date +%F_%H%M).sql
--   2. HANYA JALANKAN SEKALI SAJA! Jangan dijalankan dua kali agar jam tidak
--      bergeser +14 jam.
--   3. Urutan ideal:
--      a) Backup database
--      b) Jalankan script ini di VPS
--      c) Deploy ulang aplikasi (grapi-app) yang sudah memakai TZ=Asia/Jakarta
--
-- Cara menjalankan di VPS:
--   docker exec -i grapi-postgres psql -U postgres -d apotekdb < scripts/fix_vps_timezone_wib.sql
-- ============================================================================

-- 1. Set default timezone database PostgreSQL ke Asia/Jakarta (WIB)
ALTER DATABASE apotekdb SET timezone TO 'Asia/Jakarta';

-- 2. Geser semua kolom TIMESTAMP (tanpa timezone) yang sebelumnya tersimpan dalam UTC (+00) menjadi WIB (+07)
--    Kolom bertipe DATE (expiry_date, due_date, expense_date, purchase_date) TIDAK diubah.
BEGIN;

-- Penjualan & Retur
UPDATE sales
SET sale_date  = sale_date + INTERVAL '7 hours',
    created_at = CASE WHEN created_at IS NOT NULL THEN created_at + INTERVAL '7 hours' ELSE NULL END,
    updated_at = CASE WHEN updated_at IS NOT NULL THEN updated_at + INTERVAL '7 hours' ELSE NULL END;

UPDATE sales_details
SET created_at = created_at + INTERVAL '7 hours'
WHERE created_at IS NOT NULL;

UPDATE sales_returns
SET return_date = return_date + INTERVAL '7 hours',
    created_at  = CASE WHEN created_at IS NOT NULL THEN created_at + INTERVAL '7 hours' ELSE NULL END,
    updated_at  = CASE WHEN updated_at IS NOT NULL THEN updated_at + INTERVAL '7 hours' ELSE NULL END;

UPDATE sales_return_details
SET created_at = created_at + INTERVAL '7 hours'
WHERE created_at IS NOT NULL;

-- Shift Kasir
UPDATE cashier_shifts
SET start_time = start_time + INTERVAL '7 hours',
    end_time   = CASE WHEN end_time IS NOT NULL THEN end_time + INTERVAL '7 hours' ELSE NULL END,
    created_at = CASE WHEN created_at IS NOT NULL THEN created_at + INTERVAL '7 hours' ELSE NULL END,
    updated_at = CASE WHEN updated_at IS NOT NULL THEN updated_at + INTERVAL '7 hours' ELSE NULL END;

-- Mutasi Stok, Stock Opname, & Transfer Stok
UPDATE stock_movements
SET created_at = created_at + INTERVAL '7 hours'
WHERE created_at IS NOT NULL;

UPDATE stock_opnames
SET opname_date = opname_date + INTERVAL '7 hours',
    created_at  = CASE WHEN created_at IS NOT NULL THEN created_at + INTERVAL '7 hours' ELSE NULL END,
    updated_at  = CASE WHEN updated_at IS NOT NULL THEN updated_at + INTERVAL '7 hours' ELSE NULL END;

UPDATE stock_transfers
SET transfer_date = transfer_date + INTERVAL '7 hours',
    created_at    = CASE WHEN created_at IS NOT NULL THEN created_at + INTERVAL '7 hours' ELSE NULL END,
    updated_at    = CASE WHEN updated_at IS NOT NULL THEN updated_at + INTERVAL '7 hours' ELSE NULL END;

-- Hutang, Pembayaran Hutang, Pengeluaran, & Pembelian
UPDATE debt_payments
SET payment_date = payment_date + INTERVAL '7 hours',
    created_at   = created_at + INTERVAL '7 hours';

UPDATE debts
SET created_at = created_at + INTERVAL '7 hours',
    updated_at = updated_at + INTERVAL '7 hours';

UPDATE expenses
SET created_at = created_at + INTERVAL '7 hours',
    updated_at = updated_at + INTERVAL '7 hours';

UPDATE purchases
SET created_at = CASE WHEN created_at IS NOT NULL THEN created_at + INTERVAL '7 hours' ELSE NULL END,
    updated_at = CASE WHEN updated_at IS NOT NULL THEN updated_at + INTERVAL '7 hours' ELSE NULL END;

UPDATE purchase_details
SET created_at = created_at + INTERVAL '7 hours'
WHERE created_at IS NOT NULL;

-- Inventori & Batch
UPDATE inventory
SET created_at = created_at + INTERVAL '7 hours',
    updated_at = updated_at + INTERVAL '7 hours';

UPDATE inventory_batches
SET created_at = CASE WHEN created_at IS NOT NULL THEN created_at + INTERVAL '7 hours' ELSE NULL END,
    updated_at = CASE WHEN updated_at IS NOT NULL THEN updated_at + INTERVAL '7 hours' ELSE NULL END;

COMMIT;

-- 3. Verifikasi hasil
SELECT NOW() AS waktu_db_sekarang;
SELECT id, sale_date, created_at FROM sales ORDER BY id DESC LIMIT 5;
