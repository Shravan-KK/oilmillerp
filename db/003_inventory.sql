-- =====================================================================
-- Cold-Pressed Oil Mill ERP — Module 5 (inventory/): Lots, Ledger & Views
-- =====================================================================

BEGIN;

DO $$
BEGIN
  CREATE TYPE ownership_type AS ENUM ('OWNED', 'JOB_WORK');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE stock_txn_type AS ENUM (
    'OPENING_BALANCE',
    'PURCHASE_IN',
    'PROD_CONSUME',
    'PROD_OUTPUT',
    'PROCESS_LOSS',
    'PACK_CONSUME',
    'PACK_OUTPUT',
    'SALE_OUT',
    'RETURN_IN',
    'ADJUSTMENT',
    'REVERSAL'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION prevent_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; insert a reversal or adjustment row instead', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS stock_lots (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_code           TEXT           NOT NULL UNIQUE,
  item_id            UUID           NOT NULL REFERENCES items (id),
  source_type        TEXT           NOT NULL CHECK (
    source_type IN ('PURCHASE', 'PRODUCTION', 'BOTTLING', 'OPENING_STOCK')
  ),
  ownership          ownership_type NOT NULL DEFAULT 'OWNED',
  owner_party_id     UUID           REFERENCES parties (id),
  unit_cost_paise    INTEGER        NOT NULL DEFAULT 0 CHECK (unit_cost_paise >= 0),
  moisture_pct       NUMERIC(5, 2)  CHECK (moisture_pct IS NULL OR (moisture_pct BETWEEN 0 AND 100)),
  lab_report_url     TEXT,
  received_or_mfg_at TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  best_before_at     TIMESTAMPTZ,

  CONSTRAINT chk_lot_jobwork_owner CHECK (
    ownership <> 'JOB_WORK' OR owner_party_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_stock_lots_fifo
  ON stock_lots (item_id, ownership, received_or_mfg_at);

CREATE TABLE IF NOT EXISTS stock_ledger (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id        UUID           NOT NULL REFERENCES items (id),
  lot_id         UUID           REFERENCES stock_lots (id),
  ownership      ownership_type NOT NULL DEFAULT 'OWNED',
  owner_party_id UUID           REFERENCES parties (id),
  qty_delta      INTEGER        NOT NULL CHECK (qty_delta <> 0),
  txn_type       stock_txn_type NOT NULL,
  ref_type       TEXT           NOT NULL CHECK (
    ref_type IN ('OPENING_STOCK', 'PURCHASE', 'CRUSHING_BATCH', 'BOTTLING_RUN', 'INVOICE', 'RECON', 'REVERSAL')
  ),
  ref_id         UUID           NOT NULL,
  note           TEXT,
  created_at     TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_ledger_jobwork_owner CHECK (
    ownership <> 'JOB_WORK' OR owner_party_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_ledger_item_own ON stock_ledger (item_id, ownership);
CREATE INDEX IF NOT EXISTS idx_ledger_lot ON stock_ledger (lot_id) WHERE lot_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ledger_ref ON stock_ledger (ref_type, ref_id);

DROP TRIGGER IF EXISTS trg_no_stock_ledger_mutation ON stock_ledger;
CREATE TRIGGER trg_no_stock_ledger_mutation
  BEFORE UPDATE OR DELETE ON stock_ledger
  FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

CREATE OR REPLACE VIEW v_stock_balances AS
SELECT
  i.id AS item_id,
  i.sku,
  i.name,
  i.type,
  i.base_unit,
  s.ownership,
  s.owner_party_id,
  SUM(s.qty_delta) AS balance_qty,
  CASE
    WHEN i.base_unit = 'GRAM' AND i.density_grams_per_litre > 0
      THEN ROUND(SUM(s.qty_delta)::NUMERIC / i.density_grams_per_litre, 2)
    ELSE NULL
  END AS approx_litres
FROM stock_ledger s
JOIN items i ON i.id = s.item_id
GROUP BY i.id, s.ownership, s.owner_party_id;

CREATE OR REPLACE VIEW v_lot_balances AS
SELECT
  l.id AS lot_id,
  l.lot_code,
  l.item_id,
  l.ownership,
  l.owner_party_id,
  l.unit_cost_paise,
  l.received_or_mfg_at,
  COALESCE(SUM(s.qty_delta), 0) AS balance_qty
FROM stock_lots l
LEFT JOIN stock_ledger s ON s.lot_id = l.id
GROUP BY l.id;

COMMIT;
