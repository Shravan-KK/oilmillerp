-- =====================================================================
-- Cold-Pressed Oil Mill ERP — Minimal Seed Data (users & items ONLY)
--
-- Default login credentials (password hashes generated with bcryptjs, 10 rounds):
--   OWNER    | Phone: 9840011223 | Password: Owner@123
--   OPERATOR | Phone: 9840022334 | Password: Operator@123
--   CASHIER  | Phone: 9840033445 | Password: Cashier@123
-- =====================================================================

BEGIN;

-- 1. Seed Users (Module 0: kernel)
INSERT INTO users (name, phone, password_hash, role, is_active)
VALUES
  (
    'Senthil Kumar',
    '9840011223',
    '$2b$10$HULuNkD7JyZq1TtqchhM1uqmYM87wAfpehRi6wXeuULWCbwGPIx2q',
    'OWNER',
    TRUE
  ),
  (
    'Murugan V',
    '9840022334',
    '$2b$10$z6ET.cibA8OcpZxVMKP2Ve7DFuuUwUxZjT7/TGUDnlswnWqEusM3S',
    'OPERATOR',
    TRUE
  ),
  (
    'Kavitha R',
    '9840033445',
    '$2b$10$FmvM9EJbatpnHjnJbb/ol.rEhwngKq40wUDjxoTOhXAWIS7/6p0bi',
    'CASHIER',
    TRUE
  )
ON CONFLICT (phone) DO NOTHING;

-- 2. Seed Items (Module 0: kernel — all 7 item_type categories)
INSERT INTO items (
  sku,
  name,
  type,
  base_unit,
  density_grams_per_litre,
  pack_volume_ml,
  shelf_life_months,
  default_price_paise,
  hsn_code,
  gst_rate_bps,
  reorder_level_qty,
  is_active
)
VALUES
  -- RAW_SEED (weights in grams; default_price_paise is reference rate per kg)
  ('SEED-GN-001',  'Groundnut Kernel (Pollachi Bold)',     'RAW_SEED',     'GRAM',  NULL, NULL, NULL, 13500, '1202', 0,    250000, TRUE),
  ('SEED-SES-001', 'Black Gingelly / Sesame Seed',         'RAW_SEED',     'GRAM',  NULL, NULL, NULL, 16500, '1207', 500,  150000, TRUE),
  ('SEED-COP-001', 'Sun-Dried Ball Copra',                 'RAW_SEED',     'GRAM',  NULL, NULL, NULL, 14500, '1203', 500,  200000, TRUE),

  -- ADDITIVE
  ('ADD-PJAG-001', 'Palm Jaggery (Karupatti)',             'ADDITIVE',     'GRAM',  NULL, NULL, 12,   22000, '1701', 0,    25000,  TRUE),

  -- BULK_OIL (settled chekku oil in tanks/drums)
  ('BULK-GNO-001', 'Cold-Pressed Groundnut Oil (Bulk)',    'BULK_OIL',     'GRAM',  915,  NULL, 9,    29500, '1508', 500,  100000, TRUE),
  ('BULK-SES-001', 'Cold-Pressed Gingelly Oil (Bulk)',     'BULK_OIL',     'GRAM',  920,  NULL, 12,   36000, '1515', 500,  80000,  TRUE),
  ('BULK-CNO-001', 'Cold-Pressed Coconut Oil (Bulk)',      'BULK_OIL',     'GRAM',  924,  NULL, 12,   31000, '1513', 500,  80000,  TRUE),

  -- OIL_CAKE (punnakku / khali by-product)
  ('CAKE-GN-001',  'Groundnut Oil Cake (Punnakku)',        'OIL_CAKE',     'GRAM',  NULL, NULL, 3,    4800,  '2305', 0,    100000, TRUE),
  ('CAKE-SES-001', 'Sesame Oil Cake (Ellu Punnakku)',      'OIL_CAKE',     'GRAM',  NULL, NULL, 3,    5200,  '2306', 0,    75000,  TRUE),

  -- SLUDGE (sediment / foots)
  ('SLDG-MIX-001', 'Settled Oil Sediment / Foots',         'SLUDGE',       'GRAM',  NULL, NULL, NULL, 2500,  '1522', 500,  0,      TRUE),

  -- PACKAGING (tracked in pieces)
  ('PKG-PET-0500', '500ml Food-Grade PET Bottle with Cap', 'PACKAGING',    'PIECE', NULL, 500,  NULL, 1000,  '3923', 1800, 250,    TRUE),
  ('PKG-PET-1000', '1L Food-Grade PET Bottle with Cap',    'PACKAGING',    'PIECE', NULL, 1000, NULL, 1400,  '3923', 1800, 200,    TRUE),
  ('PKG-PET-2000', '2L Food-Grade PET Bottle with Cap',    'PACKAGING',    'PIECE', NULL, 2000, NULL, 2200,  '3923', 1800, 120,    TRUE),
  ('PKG-PET-5000', '5L Food-Grade PET Can with Cap',       'PACKAGING',    'PIECE', NULL, 5000, NULL, 4200,  '3923', 1800, 80,     TRUE),
  ('PKG-TIN-15000','15L Square Tin Container',             'PACKAGING',    'PIECE', NULL, 15000,NULL, 14500, '7310', 1800, 30,     TRUE),

  -- FINISHED_SKU (bottled retail/wholesale SKUs)
  ('SKU-GNO-1000', 'Chekku Groundnut Oil — 1L Bottle',     'FINISHED_SKU', 'PIECE', 915,  1000, 9,    34000, '1508', 500,  50,     TRUE),
  ('SKU-GNO-0500', 'Chekku Groundnut Oil — 500ml Bottle',  'FINISHED_SKU', 'PIECE', 915,  500,  9,    17500, '1508', 500,  60,     TRUE),
  ('SKU-SES-1000', 'Chekku Gingelly Oil — 1L Bottle',      'FINISHED_SKU', 'PIECE', 920,  1000, 12,   41000, '1515', 500,  40,     TRUE),
  ('SKU-CNO-0500', 'Chekku Coconut Oil — 500ml Bottle',    'FINISHED_SKU', 'PIECE', 924,  500,  12,   19000, '1513', 500,  50,     TRUE)
ON CONFLICT (sku) DO NOTHING;

COMMIT;
