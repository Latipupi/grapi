-- V33__Fix_Multi_Tenant_Unique_Constraints.sql
-- Mengubah constraint UNIQUE global pada product_categories(name) dan products(sku)
-- menjadi UNIQUE per tenant (tenant_id, name) dan (tenant_id, sku)
-- agar antar apotek (multi-tenant) dapat menggunakan nama kategori dan SKU/barcode yang sama.

DO $$
DECLARE
    r RECORD;
BEGIN
    -- Hapus constraint UNIQUE lama pada kolom name saja di tabel product_categories
    FOR r IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'product_categories'::regclass
          AND contype = 'u'
          AND array_length(conkey, 1) = 1
          AND conkey[1] = (
              SELECT attnum FROM pg_attribute
              WHERE attrelid = 'product_categories'::regclass AND attname = 'name'
          )
    LOOP
        EXECUTE format('ALTER TABLE product_categories DROP CONSTRAINT %I', r.conname);
    END LOOP;

    -- Hapus constraint UNIQUE lama pada kolom sku saja di tabel products
    FOR r IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'products'::regclass
          AND contype = 'u'
          AND array_length(conkey, 1) = 1
          AND conkey[1] = (
              SELECT attnum FROM pg_attribute
              WHERE attrelid = 'products'::regclass AND attname = 'sku'
          )
    LOOP
        EXECUTE format('ALTER TABLE products DROP CONSTRAINT %I', r.conname);
    END LOOP;
END $$;

ALTER TABLE product_categories
    ADD CONSTRAINT uq_product_categories_tenant_name UNIQUE (tenant_id, name);

ALTER TABLE products
    ADD CONSTRAINT uq_products_tenant_sku UNIQUE (tenant_id, sku);
