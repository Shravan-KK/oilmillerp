-- =====================================================================
-- Cold-Pressed Oil Mill ERP — Seed Data for parties (Module 0: kernel/)
-- =====================================================================

BEGIN;

INSERT INTO parties (
  name,
  phone,
  address,
  state_code,
  gstin,
  is_supplier,
  is_customer,
  is_job_work_client,
  credit_limit_paise,
  is_active
)
SELECT * FROM (
  VALUES
    (
      'Pollachi Groundnut Farmers Co-op',
      '9442211001',
      'Market Road, Pollachi, Coimbatore - 642001',
      '33',
      '33AABCP1234A1Z5',
      TRUE, FALSE, FALSE,
      0, TRUE
    ),
    (
      'Erode Gingelly Traders',
      '9443322002',
      'Agraharam Street, Erode - 638001',
      '33',
      '33AAACE5678B1Z2',
      TRUE, FALSE, FALSE,
      0, TRUE
    ),
    (
      'Kovai Organic Mart',
      '9842233003',
      'RS Puram, Coimbatore - 641002',
      '33',
      '33AAACK9012C1Z8',
      FALSE, TRUE, FALSE,
      5000000, TRUE
    ),
    (
      'Anbu Provisions & Departmental',
      '9894044004',
      'Gandhi Bazaar, Tiruppur - 641604',
      '33',
      NULL,
      FALSE, TRUE, FALSE,
      1500000, TRUE
    ),
    (
      'Palanisamy Farm (Job-Work)',
      '9787055005',
      'Udumalpet Road, Kangayam - 638701',
      '33',
      NULL,
      FALSE, FALSE, TRUE,
      0, TRUE
    )
) AS seed(
  name,
  phone,
  address,
  state_code,
  gstin,
  is_supplier,
  is_customer,
  is_job_work_client,
  credit_limit_paise,
  is_active
)
WHERE NOT EXISTS (
  SELECT 1 FROM parties p WHERE p.phone = seed.phone
);

COMMIT;
