-- =====================================================================
-- Cold-Pressed Oil Mill ERP — Seed Opening Stock (Module 5: inventory/)
-- Idempotent: only inserts lots/ledger rows if each lot_code is absent.
-- =====================================================================

BEGIN;

WITH seed_rows (lot_code, sku, qty, unit_cost_paise, moisture_pct, note) AS (
  VALUES
    ('LOT-OPEN-001', 'SEED-GN-001',  420000, 13200, 6.80, 'Opening groundnut kernel stock — Godown Bay A'),
    ('LOT-OPEN-002', 'SEED-SES-001', 120000, 16000, 5.40, 'Opening black gingelly stock (below 150 kg reorder)'),
    ('LOT-OPEN-003', 'BULK-GNO-001', 183000, 27500, NULL, 'Opening settled cold-pressed groundnut oil — Tank #1'),
    ('LOT-OPEN-004', 'CAKE-GN-001',  160000, 4200,  NULL, 'Opening groundnut punnakku bags'),
    ('LOT-OPEN-005', 'PKG-PET-1000', 450,    1350,  NULL, 'Opening 1L food-grade PET bottles with caps'),
    ('LOT-OPEN-006', 'SKU-GNO-1000', 85,     29000, NULL, 'Opening retail shelf stock — 1L Groundnut Oil'),
    ('LOT-OPEN-007', 'SKU-GNO-0500', 40,     15000, NULL, 'Opening retail shelf stock — 500ml Groundnut Oil (low stock)'),
    ('LOT-OPEN-008', 'PKG-PET-0500', 180,    1000,  NULL, 'Opening 500ml empty PET bottles (below 250 reorder)'),
    ('LOT-OPEN-009', 'PKG-PET-2000', 160,    2200,  NULL, 'Opening 2L empty PET bottles with caps'),
    ('LOT-OPEN-010', 'PKG-PET-5000', 55,     4200,  NULL, 'Opening 5L empty PET cans (below 80 reorder)')
),
inserted_lots AS (
  INSERT INTO stock_lots (
    lot_code,
    item_id,
    source_type,
    ownership,
    unit_cost_paise,
    moisture_pct
  )
  SELECT
    sr.lot_code,
    i.id,
    'OPENING_STOCK',
    'OWNED',
    sr.unit_cost_paise,
    sr.moisture_pct
  FROM seed_rows sr
  JOIN items i ON i.sku = sr.sku
  ON CONFLICT (lot_code) DO NOTHING
  RETURNING id, lot_code, item_id, ownership
)
INSERT INTO stock_ledger (
  item_id,
  lot_id,
  ownership,
  qty_delta,
  txn_type,
  ref_type,
  ref_id,
  note
)
SELECT
  il.item_id,
  il.id,
  il.ownership,
  sr.qty,
  'OPENING_BALANCE',
  'OPENING_STOCK',
  il.id,
  sr.note
FROM inserted_lots il
JOIN seed_rows sr ON sr.lot_code = il.lot_code;

COMMIT;
