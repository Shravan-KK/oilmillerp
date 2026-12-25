-- =====================================================================
-- Cold-Pressed Oil Mill ERP — Module 0 (kernel/): Parties Table
-- Single table for suppliers, customers, and job-work clients.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS parties (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name               TEXT        NOT NULL,
  phone              TEXT,
  address            TEXT,
  state_code         CHAR(2)     NOT NULL DEFAULT '33', -- '33' = Tamil Nadu
  gstin              TEXT,                              -- NULL for unregistered / walk-in
  is_supplier        BOOLEAN     NOT NULL DEFAULT FALSE,
  is_customer        BOOLEAN     NOT NULL DEFAULT FALSE,
  is_job_work_client BOOLEAN     NOT NULL DEFAULT FALSE,
  credit_limit_paise INTEGER     NOT NULL DEFAULT 0 CHECK (credit_limit_paise >= 0),
  is_active          BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_parties_phone ON parties (phone);

COMMIT;
