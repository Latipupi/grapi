-- ============================================================================
-- GRAPI (G-APOTEK) — DEMO TENANT SEEDER SCRIPT (PostgreSQL)
-- Target Profil Klien : Pemilik Apotek (1-2 Cabang / Skala Berkembang)
-- Tenant ID           : demo-farma
-- Nama Apotek         : Apotek Sehat Mandiri
--
-- Akun Demo (Password semua akun: demo1234):
--   1. owner_demo     (Role: OWNER)   -> Akses penuh + Laporan Laba Rugi & Neraca
--   2. apoteker_demo  (Role: STAFF)   -> Stok, Pembelian, FEFO (tanpa Laba Rugi)
--   3. kasir_demo     (Role: CASHIER) -> Fokus POS Kasir & Shift
--
-- Cara menjalankan (Docker VPS / Lokal):
--   docker exec -i grapi-postgres psql -U postgres -d apotekdb < demo/seed_demo_tenant.sql
--
-- Script ini IDEMPOTEN: aman dijalankan ulang sebelum presentasi untuk mereset
-- data tenant 'demo-farma' tanpa menyentuh tenant lain!
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

DO $$
DECLARE
    v_tenant       TEXT := 'demo-farma';
    v_pw_hash      TEXT := crypt('demo1234', gen_salt('bf', 10));

    v_b_pusat      BIGINT;
    v_b_timur      BIGINT;

    v_u_owner      BIGINT;
    v_u_apoteker   BIGINT;
    v_u_kasir      BIGINT;

    v_c_analgesik  BIGINT;
    v_c_antibiotik BIGINT;
    v_c_vitamin    BIGINT;
    v_c_lambung    BIGINT;
    v_c_flu        BIGINT;

    v_s_kf         BIGINT;
    v_s_enseval    BIGINT;
    v_s_aam        BIGINT;

    v_cust1        BIGINT;
    v_cust2        BIGINT;
    v_cust3        BIGINT;
    v_cust4        BIGINT;

    v_p_pct        BIGINT;
    v_p_amox       BIGINT;
    v_p_vitc       BIGINT;
    v_p_omep       BIGINT;
    v_p_obh        BIGINT;
    v_p_cetir      BIGINT;
    v_p_anta       BIGINT;
    v_p_neuro      BIGINT;
    v_p_sanmol     BIGINT;
    v_p_imboost    BIGINT;

    v_bat_pct_1    BIGINT;
    v_bat_pct_2    BIGINT;
    v_bat_amox_1   BIGINT;
    v_bat_vitc_1   BIGINT;
    v_bat_omep_1   BIGINT;
    v_bat_obh_1    BIGINT;
    v_bat_cetir_1  BIGINT;
    v_bat_anta_1   BIGINT;
    v_bat_neuro_1  BIGINT;
    v_bat_sanmol_1 BIGINT;
    v_bat_imboost_1 BIGINT;

    v_bat_pct_t    BIGINT;
    v_bat_vitc_t   BIGINT;
    v_bat_obh_t    BIGINT;

    v_sale_id      BIGINT;
BEGIN
    -- ========================================================================
    -- 0. BERSIHKAN DATA LAMA KHUSUS TENANT 'demo-farma' SAJA
    -- ========================================================================
    DELETE FROM debt_payments WHERE debt_id IN (SELECT id FROM debts WHERE tenant_id = v_tenant);
    DELETE FROM debts WHERE tenant_id = v_tenant;
    DELETE FROM expenses WHERE tenant_id = v_tenant;
    DELETE FROM sales_return_details WHERE sales_return_id IN (SELECT id FROM sales_returns WHERE tenant_id = v_tenant);
    DELETE FROM sales_returns WHERE tenant_id = v_tenant;
    DELETE FROM sale_detail_ingredients WHERE sale_detail_id IN (
        SELECT sd.id FROM sales_details sd JOIN sales s ON sd.sale_id = s.id WHERE s.tenant_id = v_tenant
    );
    DELETE FROM sales_details WHERE sale_id IN (SELECT id FROM sales WHERE tenant_id = v_tenant);
    DELETE FROM sales WHERE tenant_id = v_tenant;
    DELETE FROM cashier_shifts WHERE tenant_id = v_tenant;
    DELETE FROM stock_movements WHERE tenant_id = v_tenant;
    DELETE FROM stock_opname_details WHERE stock_opname_id IN (SELECT id FROM stock_opnames WHERE tenant_id = v_tenant);
    DELETE FROM stock_opnames WHERE tenant_id = v_tenant;
    DELETE FROM stock_transfer_details WHERE transfer_id IN (SELECT id FROM stock_transfers WHERE tenant_id = v_tenant);
    DELETE FROM stock_transfers WHERE tenant_id = v_tenant;
    DELETE FROM purchase_details WHERE purchase_id IN (SELECT id FROM purchases WHERE tenant_id = v_tenant);
    DELETE FROM purchases WHERE tenant_id = v_tenant;
    DELETE FROM inventory_batches WHERE tenant_id = v_tenant;
    DELETE FROM inventory WHERE tenant_id = v_tenant;
    DELETE FROM product_recommendations WHERE tenant_id = v_tenant;
    DELETE FROM product_unit_prices WHERE product_unit_id IN (
        SELECT pu.id FROM product_units pu JOIN products p ON pu.product_id = p.id WHERE p.tenant_id = v_tenant
    );
    DELETE FROM product_units WHERE product_id IN (SELECT id FROM products WHERE tenant_id = v_tenant);
    DELETE FROM products WHERE tenant_id = v_tenant;
    DELETE FROM product_categories WHERE tenant_id = v_tenant;
    DELETE FROM suppliers WHERE tenant_id = v_tenant;
    DELETE FROM customers WHERE tenant_id = v_tenant;
    DELETE FROM users WHERE tenant_id = v_tenant OR username IN ('owner_demo', 'apoteker_demo', 'kasir_demo');
    DELETE FROM branches WHERE tenant_id = v_tenant;
    DELETE FROM tenants WHERE id = v_tenant;

    -- ========================================================================
    -- 1. TENANT DEMO (Paket PRO_300K: 2 Cabang, 5 User)
    -- ========================================================================
    INSERT INTO tenants (
        id, name, is_active, subscription_plan, billing_status,
        expired_at, max_users, max_branches, price,
        whatsapp_number, email, phone, npwp, address, created_at, updated_at
    ) VALUES (
        v_tenant,
        'Apotek Sehat Mandiri',
        TRUE,
        'PRO_300K',
        'ACTIVE',
        NOW() + INTERVAL '30 days',
        5,
        2,
        300000,
        '6285221081755',
        'admin@sehatmandiri-demo.id',
        '022-7312456',
        '01.234.567.8-423.000',
        'Jl. Kesehatan Raya No. 88, Bandung',
        NOW(), NOW()
    );

    -- ========================================================================
    -- 2. CABANG (2 Cabang untuk Demo Multi-Cabang & Komparasi)
    -- ========================================================================
    INSERT INTO branches (name, address, phone, is_active, type, initial_capital, capital_mode, tenant_id, created_at, updated_at)
    VALUES ('Apotek Sehat Mandiri - Pusat', 'Jl. Kesehatan Raya No. 88, Bandung', '022-7312456', TRUE, 'RETAIL', 0, 'AUTO_STOCK', v_tenant, NOW(), NOW())
    RETURNING id INTO v_b_pusat;

    INSERT INTO branches (name, address, phone, is_active, type, initial_capital, capital_mode, tenant_id, created_at, updated_at)
    VALUES ('Apotek Sehat Mandiri - Cabang Timur', 'Jl. Soekarno Hatta No. 210, Bandung', '022-7398811', TRUE, 'RETAIL', 0, 'AUTO_STOCK', v_tenant, NOW(), NOW())
    RETURNING id INTO v_b_timur;

    -- ========================================================================
    -- 3. PENGGUNA (RBAC: OWNER, STAFF/APOTEKER, CASHIER)
    -- ========================================================================
    INSERT INTO users (username, password, email, full_name, role, branch_id, tenant_id, phone, created_at, updated_at)
    VALUES ('owner_demo', v_pw_hash, 'owner@sehatmandiri-demo.id', 'dr. Hendra Wijaya (Owner)', 'OWNER', v_b_pusat, v_tenant, '081211112222', NOW(), NOW())
    RETURNING id INTO v_u_owner;

    INSERT INTO users (username, password, email, full_name, role, branch_id, tenant_id, phone, created_at, updated_at)
    VALUES ('apoteker_demo', v_pw_hash, 'apt@sehatmandiri-demo.id', 'apt. Rina Kusuma, S.Farm', 'STAFF', v_b_pusat, v_tenant, '081233334444', NOW(), NOW())
    RETURNING id INTO v_u_apoteker;

    INSERT INTO users (username, password, email, full_name, role, branch_id, tenant_id, phone, created_at, updated_at)
    VALUES ('kasir_demo', v_pw_hash, 'kasir@sehatmandiri-demo.id', 'Siti Nurhaliza (Kasir)', 'CASHIER', v_b_pusat, v_tenant, '081255556666', NOW(), NOW())
    RETURNING id INTO v_u_kasir;

    -- ========================================================================
    -- 4. KATEGORI OBAT
    -- ========================================================================
    INSERT INTO product_categories (name, description, tenant_id, created_at, updated_at)
    VALUES ('Analgesik & Antipiretik', 'Obat pereda nyeri dan penurun demam', v_tenant, NOW(), NOW()) RETURNING id INTO v_c_analgesik;

    INSERT INTO product_categories (name, description, tenant_id, created_at, updated_at)
    VALUES ('Antibiotik', 'Obat resep anti infeksi bakteri', v_tenant, NOW(), NOW()) RETURNING id INTO v_c_antibiotik;

    INSERT INTO product_categories (name, description, tenant_id, created_at, updated_at)
    VALUES ('Vitamin & Suplemen', 'Suplemen daya tahan tubuh & multivitamin', v_tenant, NOW(), NOW()) RETURNING id INTO v_c_vitamin;

    INSERT INTO product_categories (name, description, tenant_id, created_at, updated_at)
    VALUES ('Lambung & Pencernaan', 'Obat maag, asam lambung, dan pencernaan', v_tenant, NOW(), NOW()) RETURNING id INTO v_c_lambung;

    INSERT INTO product_categories (name, description, tenant_id, created_at, updated_at)
    VALUES ('Batuk, Flu & Alergi', 'Obat flu, batuk berdahak/kering, antihistamin', v_tenant, NOW(), NOW()) RETURNING id INTO v_c_flu;

    -- ========================================================================
    -- 5. SUPPLIER PBF
    -- ========================================================================
    INSERT INTO suppliers (name, address, phone, email, pic, is_active, tenant_id, created_at, updated_at)
    VALUES ('PT Kimia Farma Trading & Distribution', 'Jl. Pajajaran No. 45, Bandung', '022-4201122', 'order@kftd-demo.id', 'Budi Santoso', TRUE, v_tenant, NOW(), NOW())
    RETURNING id INTO v_s_kf;

    INSERT INTO suppliers (name, address, phone, email, pic, is_active, tenant_id, created_at, updated_at)
    VALUES ('PT Enseval Putera Megatrading', 'Jl. Soekarno Hatta No. 500, Bandung', '022-7563344', 'sales@enseval-demo.id', 'Dewi Lestari', TRUE, v_tenant, NOW(), NOW())
    RETURNING id INTO v_s_enseval;

    INSERT INTO suppliers (name, address, phone, email, pic, is_active, tenant_id, created_at, updated_at)
    VALUES ('PT Anugrah Argon Medica (AAM)', 'Jl. Industri Barat No. 12, Cimahi', '022-6642211', 'order@aam-demo.id', 'Agus Pratama', TRUE, v_tenant, NOW(), NOW())
    RETURNING id INTO v_s_aam;

    -- ========================================================================
    -- 6. PELANGGAN LOYAL
    -- ========================================================================
    INSERT INTO customers (name, phone, address, email, is_active, tenant_id, created_at, updated_at)
    VALUES ('Ibu Ratna Sari', '081320001001', 'Komplek Griya Asri Blok B4', 'ratna@mail.id', TRUE, v_tenant, NOW(), NOW()) RETURNING id INTO v_cust1;

    INSERT INTO customers (name, phone, address, email, is_active, tenant_id, created_at, updated_at)
    VALUES ('Bpk. Ahmad Fauzi', '081320001002', 'Jl. Melati No. 15', 'ahmad@mail.id', TRUE, v_tenant, NOW(), NOW()) RETURNING id INTO v_cust2;

    INSERT INTO customers (name, phone, address, email, is_active, tenant_id, created_at, updated_at)
    VALUES ('Klinik Pratama Harapan', '081320001003', 'Jl. Merdeka No. 99', 'klinik@harapan.id', TRUE, v_tenant, NOW(), NOW()) RETURNING id INTO v_cust3;

    INSERT INTO customers (name, phone, address, email, is_active, tenant_id, created_at, updated_at)
    VALUES ('Ibu Nining Suryani', '081320001004', 'Perum Permata Indah No. 22', 'nining@mail.id', TRUE, v_tenant, NOW(), NOW()) RETURNING id INTO v_cust4;

    -- ========================================================================
    -- 7. PRODUK OBAT + MULTI-SATUAN (Tablet/Strip/Box)
    -- ========================================================================
    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_analgesik, v_s_kf, v_b_pusat, 'Paracetamol 500mg Generik', 'DM-PCT500', '899100100001', 'Penurun panas & pereda nyeri', 'Paracetamol 500mg', TRUE, 350, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_pct;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_pct, 'Tablet', 1, TRUE, 500, NOW(), NOW()),
        (v_p_pct, 'Strip', 10, FALSE, 4800, NOW(), NOW()),
        (v_p_pct, 'Box', 100, FALSE, 45000, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_antibiotik, v_s_kf, v_b_pusat, 'Amoxicillin 500mg Kaplet', 'DM-AMX500', '899100100002', 'Antibiotik spektrum luas (dengan resep)', 'Amoxicillin Trihydrate 500mg', TRUE, 650, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_amox;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_amox, 'Kaplet', 1, TRUE, 1000, NOW(), NOW()),
        (v_p_amox, 'Strip', 10, FALSE, 9500, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_vitamin, v_s_enseval, v_b_pusat, 'Enervon-C Multivitamin', 'DM-VITC01', '899100100003', 'Suplemen Vitamin C & B Kompleks', 'Vitamin C 500mg + B Complex', TRUE, 1100, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_vitc;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_vitc, 'Tablet', 1, TRUE, 1600, NOW(), NOW()),
        (v_p_vitc, 'Strip', 4, FALSE, 6200, NOW(), NOW()),
        (v_p_vitc, 'Botol', 30, FALSE, 44000, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_lambung, v_s_aam, v_b_pusat, 'Omeprazole 20mg Kapsul', 'DM-OMP20', '899100100004', 'Mengatasi GERD & asam lambung tinggi', 'Omeprazole 20mg', TRUE, 750, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_omep;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_omep, 'Kapsul', 1, TRUE, 1200, NOW(), NOW()),
        (v_p_omep, 'Strip', 10, FALSE, 11500, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_flu, v_s_enseval, v_b_pusat, 'OBH Combi Batuk Berdahak 100ml', 'DM-OBH100', '899100100005', 'Sirup pereda batuk berdahak rasa menthol', 'Succus Liquiritiae + Ammonium Chloride', TRUE, 13500, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_obh;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_obh, 'Botol', 1, TRUE, 19500, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_flu, v_s_kf, v_b_pusat, 'Cetirizine 10mg Tablet', 'DM-CET10', '899100100006', 'Antihistamin alergi tidak menyebabkan kantuk berat', 'Cetirizine HCl 10mg', TRUE, 450, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_cetir;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_cetir, 'Tablet', 1, TRUE, 800, NOW(), NOW()),
        (v_p_cetir, 'Strip', 10, FALSE, 7500, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_lambung, v_s_kf, v_b_pusat, 'Antasida Doen Kunyah', 'DM-ANT01', '899100100007', 'Pereda maag dan perut kembung', 'Al(OH)3 + Mg(OH)2', TRUE, 250, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_anta;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_anta, 'Tablet', 1, TRUE, 450, NOW(), NOW()),
        (v_p_anta, 'Strip', 10, FALSE, 4000, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_vitamin, v_s_aam, v_b_pusat, 'Neurobion Forte Pink', 'DM-NRB01', '899100100008', 'Vitamin neurotropik untuk kesemutan & pegal', 'Vitamin B1 + B6 + B12', TRUE, 3400, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_neuro;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_neuro, 'Tablet', 1, TRUE, 4800, NOW(), NOW()),
        (v_p_neuro, 'Strip', 10, FALSE, 46000, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_analgesik, v_s_enseval, v_b_pusat, 'Sanmol Sirup Anak 60ml', 'DM-SAN60', '899100100009', 'Sirup penurun demam anak rasa buah', 'Paracetamol 120mg/5ml', TRUE, 15000, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_sanmol;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_sanmol, 'Botol', 1, TRUE, 22000, NOW(), NOW());

    INSERT INTO products (category_id, supplier_id, branch_id, name, sku, barcode, description, active_substance, is_active, purchase_price, tenant_id, created_at, updated_at)
    VALUES (v_c_vitamin, v_s_aam, v_b_pusat, 'Imboost Force Kaplet', 'DM-IMB01', '899100100010', 'Imunomodulator peningkat daya tahan tubuh', 'Echinacea + Black Elderberry + Zn', TRUE, 6200, v_tenant, NOW(), NOW()) RETURNING id INTO v_p_imboost;
    INSERT INTO product_units (product_id, unit_name, conversion_to_base, is_base_unit, price_per_unit, created_at, updated_at) VALUES
        (v_p_imboost, 'Kaplet', 1, TRUE, 8800, NOW(), NOW()),
        (v_p_imboost, 'Strip', 10, FALSE, 85000, NOW(), NOW());

    -- ========================================================================
    -- 8. INVENTORY & BATCH FEFO
    --    * Paracetamol & OBH punya batch mendekati ED (< 45 hari) untuk demo FEFO!
    --    * Sanmol & Imboost sengaja stok tipis (< minimum_stock) untuk demo Alert!
    -- ========================================================================
    -- Cabang Pusat
    INSERT INTO inventory (branch_id, product_id, stock_quantity, minimum_stock, tenant_id, created_at, updated_at) VALUES
        (v_b_pusat, v_p_pct,     350, 100, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_amox,    180,  50, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_vitc,    240,  60, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_omep,    150,  50, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_obh,      28,  15, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_cetir,   200,  50, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_anta,    300,  80, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_neuro,   120,  40, v_tenant, NOW(), NOW()),
        (v_b_pusat, v_p_sanmol,    6,  15, v_tenant, NOW(), NOW()), -- Stok Menipis!
        (v_b_pusat, v_p_imboost,  12,  30, v_tenant, NOW(), NOW()); -- Stok Menipis!

    -- Batch FEFO Cabang Pusat
    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_pct, 'PCT-ED-DEKAT', CURRENT_DATE + 35, 50, 350, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_pct_1;
    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_pct, 'PCT-2028-A', CURRENT_DATE + 450, 300, 350, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_pct_2;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_amox, 'AMX-2027-B1', CURRENT_DATE + 365, 180, 650, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_amox_1;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_vitc, 'VITC-2027-C2', CURRENT_DATE + 400, 240, 1100, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_vitc_1;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_omep, 'OMP-2027-D1', CURRENT_DATE + 300, 150, 750, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_omep_1;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_obh, 'OBH-ED-45HARI', CURRENT_DATE + 42, 8, 13500, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_obh_1;
    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_obh, 'OBH-2028-E2', CURRENT_DATE + 420, 20, 13500, v_tenant, 0, NOW(), NOW());

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_cetir, 'CET-2027-F1', CURRENT_DATE + 380, 200, 450, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_cetir_1;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_anta, 'ANT-2027-G1', CURRENT_DATE + 390, 300, 250, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_anta_1;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_neuro, 'NRB-2028-H1', CURRENT_DATE + 500, 120, 3400, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_neuro_1;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_sanmol, 'SAN-2027-J1', CURRENT_DATE + 290, 6, 15000, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_sanmol_1;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_pusat, v_p_imboost, 'IMB-2027-K1', CURRENT_DATE + 310, 12, 6200, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_imboost_1;

    -- Cabang Timur (untuk Demo Transfer Stok & Komparasi Cabang)
    INSERT INTO inventory (branch_id, product_id, stock_quantity, minimum_stock, tenant_id, created_at, updated_at) VALUES
        (v_b_timur, v_p_pct,  150, 50, v_tenant, NOW(), NOW()),
        (v_b_timur, v_p_vitc, 120, 40, v_tenant, NOW(), NOW()),
        (v_b_timur, v_p_obh,   18, 10, v_tenant, NOW(), NOW());

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_timur, v_p_pct, 'PCT-TMR-01', CURRENT_DATE + 410, 150, 350, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_pct_t;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_timur, v_p_vitc, 'VITC-TMR-01', CURRENT_DATE + 380, 120, 1100, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_vitc_t;

    INSERT INTO inventory_batches (branch_id, product_id, batch_number, expiry_date, current_quantity, purchase_price, tenant_id, version, created_at, updated_at)
    VALUES (v_b_timur, v_p_obh, 'OBH-TMR-01', CURRENT_DATE + 360, 18, 13500, v_tenant, 0, NOW(), NOW()) RETURNING id INTO v_bat_obh_t;

    -- ========================================================================
    -- 9. REKOMENDASI OBAT (Cross-Selling di POS Kasir)
    -- ========================================================================
    INSERT INTO product_recommendations (product_id, recommended_product_id, notes, tenant_id, created_at) VALUES
        (v_p_pct, v_p_vitc, 'Saran apoteker: tambah Vitamin C untuk mempercepat pemulihan demam', v_tenant, NOW()),
        (v_p_amox, v_p_vitc, 'Saran apoteker: dukung daya tahan tubuh selama konsumsi antibiotik', v_tenant, NOW()),
        (v_p_omep, v_p_anta, 'Pendamping cepat untuk meredakan nyeri lambung akut', v_tenant, NOW());

    -- ========================================================================
    -- 10. TRANSAKSI PENJUALAN REALISTIS (14 HARI TERAKHIR — PUSAT & TIMUR)
    --     Supaya Dashboard, Laporan Laba Rugi, & Komparasi Cabang langsung hidup
    -- ========================================================================
    -- Transaksi 1 (12 hari lalu - Pusat - Klinik Pratama Harapan - TRANSFER)
    INSERT INTO sales (branch_id, user_id, customer_id, sale_date, total_amount, payment_method, status, notes, tenant_id, created_at, updated_at)
    VALUES (v_b_pusat, v_u_kasir, v_cust3, NOW() - INTERVAL '12 days', 2980000, 'TRANSFER', 'COMPLETED', 'Pengadaan rutin Klinik Harapan', v_tenant, NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days')
    RETURNING id INTO v_sale_id;
    INSERT INTO sales_details (sale_id, product_id, batch_id, quantity, unit_price, subtotal, purchase_price, conversion_factor, is_compound, service_fee, created_at) VALUES
        (v_sale_id, v_p_pct,     v_bat_pct_2,    400,   500,  200000,   350, 1, FALSE, 0, NOW() - INTERVAL '12 days'),
        (v_sale_id, v_p_amox,    v_bat_amox_1,   500,  1000,  500000,   650, 1, FALSE, 0, NOW() - INTERVAL '12 days'),
        (v_sale_id, v_p_omep,    v_bat_omep_1,   400,  1200,  480000,   750, 1, FALSE, 0, NOW() - INTERVAL '12 days'),
        (v_sale_id, v_p_imboost, v_bat_imboost_1,100,  8800,  880000,  6200, 1, FALSE, 0, NOW() - INTERVAL '12 days'),
        (v_sale_id, v_p_neuro,   v_bat_neuro_1,  150,  4800,  720000,  3400, 1, FALSE, 0, NOW() - INTERVAL '12 days'),
        (v_sale_id, v_p_cetir,   v_bat_cetir_1,  250,   800,  200000,   450, 1, FALSE, 0, NOW() - INTERVAL '12 days');

    -- Transaksi 2 (9 hari lalu - Pusat - Ibu Ratna Sari - QRIS)
    INSERT INTO sales (branch_id, user_id, customer_id, sale_date, total_amount, payment_method, status, notes, tenant_id, created_at, updated_at)
    VALUES (v_b_pusat, v_u_kasir, v_cust1, NOW() - INTERVAL '9 days', 1854000, 'QRIS', 'COMPLETED', 'Pembelian vitamin & obat keluarga', v_tenant, NOW() - INTERVAL '9 days', NOW() - INTERVAL '9 days')
    RETURNING id INTO v_sale_id;
    INSERT INTO sales_details (sale_id, product_id, batch_id, quantity, unit_price, subtotal, purchase_price, conversion_factor, is_compound, service_fee, created_at) VALUES
        (v_sale_id, v_p_vitc,    v_bat_vitc_1,   300,  1600,  480000,  1100, 1, FALSE, 0, NOW() - INTERVAL '9 days'),
        (v_sale_id, v_p_obh,     v_bat_obh_1,     32, 19500,  624000, 13500, 1, FALSE, 0, NOW() - INTERVAL '9 days'),
        (v_sale_id, v_p_sanmol,  v_bat_sanmol_1,  25, 22000,  550000, 15000, 1, FALSE, 0, NOW() - INTERVAL '9 days'),
        (v_sale_id, v_p_pct,     v_bat_pct_2,    400,   500,  200000,   350, 1, FALSE, 0, NOW() - INTERVAL '9 days');

    -- Transaksi 3 (6 hari lalu - Pusat - Bpk. Ahmad Fauzi - CASH)
    INSERT INTO sales (branch_id, user_id, customer_id, sale_date, total_amount, payment_method, status, notes, tenant_id, created_at, updated_at)
    VALUES (v_b_pusat, v_u_kasir, v_cust2, NOW() - INTERVAL '6 days', 2436000, 'CASH', 'COMPLETED', 'Penjualan tunai harian', v_tenant, NOW() - INTERVAL '6 days', NOW() - INTERVAL '6 days')
    RETURNING id INTO v_sale_id;
    INSERT INTO sales_details (sale_id, product_id, batch_id, quantity, unit_price, subtotal, purchase_price, conversion_factor, is_compound, service_fee, created_at) VALUES
        (v_sale_id, v_p_neuro,   v_bat_neuro_1,  200,  4800,  960000,  3400, 1, FALSE, 0, NOW() - INTERVAL '6 days'),
        (v_sale_id, v_p_imboost, v_bat_imboost_1, 80,  8800,  704000,  6200, 1, FALSE, 0, NOW() - INTERVAL '6 days'),
        (v_sale_id, v_p_omep,    v_bat_omep_1,   310,  1200,  372000,   750, 1, FALSE, 0, NOW() - INTERVAL '6 days'),
        (v_sale_id, v_p_amox,    v_bat_amox_1,   400,  1000,  400000,   650, 1, FALSE, 0, NOW() - INTERVAL '6 days');

    -- Transaksi 4 (3 hari lalu - Pusat - Ibu Nining - QRIS)
    INSERT INTO sales (branch_id, user_id, customer_id, sale_date, total_amount, payment_method, status, notes, tenant_id, created_at, updated_at)
    VALUES (v_b_pusat, v_u_kasir, v_cust4, NOW() - INTERVAL '3 days', 1975000, 'QRIS', 'COMPLETED', 'Pembelian resep & suplemen', v_tenant, NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days')
    RETURNING id INTO v_sale_id;
    INSERT INTO sales_details (sale_id, product_id, batch_id, quantity, unit_price, subtotal, purchase_price, conversion_factor, is_compound, service_fee, created_at) VALUES
        (v_sale_id, v_p_sanmol,  v_bat_sanmol_1,  35, 22000,  770000, 15000, 1, FALSE, 0, NOW() - INTERVAL '3 days'),
        (v_sale_id, v_p_obh,     v_bat_obh_1,     30, 19500,  585000, 13500, 1, FALSE, 0, NOW() - INTERVAL '3 days'),
        (v_sale_id, v_p_vitc,    v_bat_vitc_1,   250,  1600,  400000,  1100, 1, FALSE, 0, NOW() - INTERVAL '3 days'),
        (v_sale_id, v_p_anta,    v_bat_anta_1,   488,   450,  220000,   250, 1, FALSE, 0, NOW() - INTERVAL '3 days');

    -- Transaksi 5 (Hari ini - Pusat - Tunai)
    INSERT INTO sales (branch_id, user_id, customer_id, sale_date, total_amount, payment_method, status, notes, tenant_id, created_at, updated_at)
    VALUES (v_b_pusat, v_u_kasir, v_cust1, NOW() - INTERVAL '2 hours', 1420000, 'CASH', 'COMPLETED', 'Penjualan shift pagi hari ini', v_tenant, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours')
    RETURNING id INTO v_sale_id;
    INSERT INTO sales_details (sale_id, product_id, batch_id, quantity, unit_price, subtotal, purchase_price, conversion_factor, is_compound, service_fee, created_at) VALUES
        (v_sale_id, v_p_imboost, v_bat_imboost_1, 60,  8800,  528000,  6200, 1, FALSE, 0, NOW() - INTERVAL '2 hours'),
        (v_sale_id, v_p_neuro,   v_bat_neuro_1,  100,  4800,  480000,  3400, 1, FALSE, 0, NOW() - INTERVAL '2 hours'),
        (v_sale_id, v_p_cetir,   v_bat_cetir_1,  200,   800,  160000,   450, 1, FALSE, 0, NOW() - INTERVAL '2 hours'),
        (v_sale_id, v_p_omep,    v_bat_omep_1,   210,  1200,  252000,   750, 1, FALSE, 0, NOW() - INTERVAL '2 hours');

    -- Transaksi 6 (5 hari lalu - Cabang Timur - untuk Komparasi Cabang!)
    INSERT INTO sales (branch_id, user_id, customer_id, sale_date, total_amount, payment_method, status, notes, tenant_id, created_at, updated_at)
    VALUES (v_b_timur, v_u_owner, v_cust2, NOW() - INTERVAL '5 days', 2150000, 'QRIS', 'COMPLETED', 'Penjualan Cabang Timur', v_tenant, NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days')
    RETURNING id INTO v_sale_id;
    INSERT INTO sales_details (sale_id, product_id, batch_id, quantity, unit_price, subtotal, purchase_price, conversion_factor, is_compound, service_fee, created_at) VALUES
        (v_sale_id, v_p_pct,  v_bat_pct_t,  1000,   500,  500000,   350, 1, FALSE, 0, NOW() - INTERVAL '5 days'),
        (v_sale_id, v_p_vitc, v_bat_vitc_t,  500,  1600,  800000,  1100, 1, FALSE, 0, NOW() - INTERVAL '5 days'),
        (v_sale_id, v_p_obh,  v_bat_obh_t,    43, 19500,  850000, 13500, 1, FALSE, 0, NOW() - INTERVAL '5 days');

    -- Transaksi 7 (1 hari lalu - Cabang Timur)
    INSERT INTO sales (branch_id, user_id, customer_id, sale_date, total_amount, payment_method, status, notes, tenant_id, created_at, updated_at)
    VALUES (v_b_timur, v_u_owner, v_cust4, NOW() - INTERVAL '1 day', 1385000, 'CASH', 'COMPLETED', 'Penjualan tunai Cabang Timur', v_tenant, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day')
    RETURNING id INTO v_sale_id;
    INSERT INTO sales_details (sale_id, product_id, batch_id, quantity, unit_price, subtotal, purchase_price, conversion_factor, is_compound, service_fee, created_at) VALUES
        (v_sale_id, v_p_vitc, v_bat_vitc_t,  400,  1600,  640000,  1100, 1, FALSE, 0, NOW() - INTERVAL '1 day'),
        (v_sale_id, v_p_obh,  v_bat_obh_t,    30, 19500,  585000, 13500, 1, FALSE, 0, NOW() - INTERVAL '1 day'),
        (v_sale_id, v_p_pct,  v_bat_pct_t,   320,   500,  160000,   350, 1, FALSE, 0, NOW() - INTERVAL '1 day');

    -- ========================================================================
    -- 11. BIAYA OPERASIONAL (Agar Laba Bersih di Laporan Laba Rugi Realistis)
    -- ========================================================================
    INSERT INTO expenses (branch_id, category, expense_type, amount, expense_date, notes, tenant_id, created_at, updated_at) VALUES
        (v_b_pusat, 'LISTRIK', 'OPERASIONAL',  850000, CURRENT_DATE - 7, 'Tagihan listrik & internet bulanan Cabang Pusat', v_tenant, NOW(), NOW()),
        (v_b_pusat, 'GAJI',    'OPERASIONAL', 1500000, CURRENT_DATE - 4, 'Uang makan & insentif shift tim farmasi', v_tenant, NOW(), NOW()),
        (v_b_timur, 'LISTRIK', 'OPERASIONAL',  450000, CURRENT_DATE - 5, 'Tagihan listrik & kebersihan Cabang Timur', v_tenant, NOW(), NOW());

    -- ========================================================================
    -- 12. HUTANG SUPPLIER & PIUTANG PELANGGAN (Untuk Demo Menu Hutang/Piutang)
    -- ========================================================================
    INSERT INTO debts (type, branch_id, due_date, total_amount, paid_amount, status, notes, reference_number, party_name, tenant_id, created_at, updated_at) VALUES
        ('HUTANG_PEMBELIAN', v_b_pusat, CURRENT_DATE + 14, 1750000, 500000, 'PARTIAL', 'Faktur Tempo 30 Hari PBF Enseval', 'INV-ENS-2026-881', 'PT Enseval Putera Megatrading', v_tenant, NOW(), NOW()),
        ('HUTANG_PENJUALAN', v_b_pusat, CURRENT_DATE + 7,   950000, 300000, 'PARTIAL', 'Tagihan tempo pengadaan obat Klinik Pratama Harapan', 'PIU-KPH-2026-102', 'Klinik Pratama Harapan', v_tenant, NOW(), NOW());

END $$;

COMMIT;
