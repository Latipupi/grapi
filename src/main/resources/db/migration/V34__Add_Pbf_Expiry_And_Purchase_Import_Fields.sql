-- V34: Add PBF expiry return policy fields, supplier tracking on batches, and purchase invoice import fields

-- 1. Supplier: kode_suplier & ketentuan batas retur expired PBF (dalam bulan sebelum ED, default 3 bulan)
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS code VARCHAR(50);
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS expiry_return_months INTEGER DEFAULT 3;

-- 2. Inventory Batches: simpan referensi supplier/PBF asal batch
ALTER TABLE inventory_batches ADD COLUMN IF NOT EXISTS supplier_id BIGINT;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'fk_inventory_batches_supplier'
    ) THEN
        ALTER TABLE inventory_batches
            ADD CONSTRAINT fk_inventory_batches_supplier
            FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 3. Purchases: kolom tambahan untuk kesesuaian import/export faktur pembelian
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS purchase_time VARCHAR(20);
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS due_date DATE;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(19, 2) DEFAULT 0;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS shipping_cost NUMERIC(19, 2) DEFAULT 0;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(19, 2) DEFAULT 0;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS change_amount NUMERIC(19, 2) DEFAULT 0;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS order_number VARCHAR(100);
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS operator_name VARCHAR(100);
