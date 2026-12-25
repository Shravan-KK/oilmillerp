-- =====================================================================
-- Cold-Pressed Oil Mill ERP — Minimal Phase 1 Schema (Users & Items ONLY)
-- Matches Module 0 (kernel/) definitions from the master schema.
-- =====================================================================

BEGIN;

CREATE TYPE user_role AS ENUM ('OWNER', 'OPERATOR', 'CASHIER');

CREATE TYPE item_type AS ENUM (
  'RAW_SEED',       -- groundnut kernel, sesame, copra
  'ADDITIVE',       -- palm jaggery, etc.
  'BULK_OIL',       -- raw or settled cold-pressed oil
  'OIL_CAKE',       -- punnakku / khali
  'SLUDGE',         -- sediment / foots
  'PACKAGING',      -- bottle, cap, seal, label, carton
  'FINISHED_SKU'    -- packed 200ml, 500ml, 1L, 5L, 15L tin
);

CREATE TYPE base_unit AS ENUM ('GRAM', 'PIECE');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT        NOT NULL,
  phone         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  role          user_role   NOT NULL,
  is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE items (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku                     TEXT        NOT NULL UNIQUE CHECK (sku = UPPER(sku)),
  name                    TEXT        NOT NULL,
  type                    item_type   NOT NULL,
  base_unit               base_unit   NOT NULL,
  density_grams_per_litre INTEGER     CHECK (density_grams_per_litre IS NULL OR density_grams_per_litre > 0),
  pack_volume_ml          INTEGER     CHECK (pack_volume_ml IS NULL OR pack_volume_ml > 0),
  shelf_life_months       INTEGER     CHECK (shelf_life_months IS NULL OR shelf_life_months > 0),
  default_price_paise     INTEGER     NOT NULL DEFAULT 0 CHECK (default_price_paise >= 0),
  hsn_code                TEXT,       -- e.g., '1508', '1513', '1515', '2305', '2306'
  gst_rate_bps            INTEGER     NOT NULL DEFAULT 0 CHECK (gst_rate_bps BETWEEN 0 AND 10000),
  reorder_level_qty       INTEGER     NOT NULL DEFAULT 0 CHECK (reorder_level_qty >= 0),
  is_active               BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_items_type ON items (type) WHERE is_active = TRUE;

COMMIT;
