import { query } from "@/core/db/client";
import type {
  PartiesSummary,
  PartyFilter,
  PartyInput,
  PartyRow,
} from "./types";

const PARTY_COLUMNS = `
  id,
  name,
  phone,
  address,
  TRIM(state_code) AS state_code,
  gstin,
  is_supplier,
  is_customer,
  is_job_work_client,
  credit_limit_paise,
  is_active,
  created_at::text
`;

/**
 * Lists parties from `parties` with optional search, role, and active filters.
 */
export async function listParties(filter: PartyFilter = {}): Promise<PartyRow[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filter.search && filter.search.trim().length > 0) {
    params.push(`%${filter.search.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(name ILIKE $${idx} OR COALESCE(phone, '') ILIKE $${idx} OR COALESCE(gstin, '') ILIKE $${idx} OR COALESCE(address, '') ILIKE $${idx})`
    );
  }

  if (filter.role === "SUPPLIER") {
    conditions.push("is_supplier = TRUE");
  } else if (filter.role === "CUSTOMER") {
    conditions.push("is_customer = TRUE");
  } else if (filter.role === "JOB_WORK") {
    conditions.push("is_job_work_client = TRUE");
  }

  if (filter.status === "ACTIVE") {
    conditions.push("is_active = TRUE");
  } else if (filter.status === "INACTIVE") {
    conditions.push("is_active = FALSE");
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const result = await query<PartyRow>(
    `SELECT ${PARTY_COLUMNS}
     FROM parties
     ${whereClause}
     ORDER BY is_active DESC, name ASC`,
    params
  );

  return result.rows;
}

/**
 * Inserts a new party into `parties` and returns the created record.
 */
export async function createParty(input: PartyInput): Promise<PartyRow> {
  const result = await query<PartyRow>(
    `INSERT INTO parties (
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
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING ${PARTY_COLUMNS}`,
    [
      input.name,
      input.phone,
      input.address,
      input.state_code,
      input.gstin,
      input.is_supplier,
      input.is_customer,
      input.is_job_work_client,
      input.credit_limit_paise,
      input.is_active,
    ]
  );

  return result.rows[0];
}

/**
 * Updates an existing party row in `parties` and returns it, or null if not found.
 */
export async function updateParty(
  id: string,
  input: PartyInput
): Promise<PartyRow | null> {
  const result = await query<PartyRow>(
    `UPDATE parties
     SET
       name = $2,
       phone = $3,
       address = $4,
       state_code = $5,
       gstin = $6,
       is_supplier = $7,
       is_customer = $8,
       is_job_work_client = $9,
       credit_limit_paise = $10,
       is_active = $11
     WHERE id = $1
     RETURNING ${PARTY_COLUMNS}`,
    [
      id,
      input.name,
      input.phone,
      input.address,
      input.state_code,
      input.gstin,
      input.is_supplier,
      input.is_customer,
      input.is_job_work_client,
      input.credit_limit_paise,
      input.is_active,
    ]
  );

  return result.rows[0] ?? null;
}

/**
 * Soft-toggles a party's `is_active` flag.
 */
export async function setPartyActive(
  id: string,
  isActive: boolean
): Promise<PartyRow | null> {
  const result = await query<PartyRow>(
    `UPDATE parties
     SET is_active = $2
     WHERE id = $1
     RETURNING ${PARTY_COLUMNS}`,
    [id, isActive]
  );

  return result.rows[0] ?? null;
}

/**
 * Computes directory KPI counts from `parties`.
 */
export async function getPartiesSummary(): Promise<PartiesSummary> {
  const result = await query<{
    total_parties: string;
    active_parties: string;
    suppliers: string;
    customers: string;
    job_work_clients: string;
  }>(
    `SELECT
       COUNT(*) AS total_parties,
       COUNT(*) FILTER (WHERE is_active) AS active_parties,
       COUNT(*) FILTER (WHERE is_active AND is_supplier) AS suppliers,
       COUNT(*) FILTER (WHERE is_active AND is_customer) AS customers,
       COUNT(*) FILTER (WHERE is_active AND is_job_work_client) AS job_work_clients
     FROM parties`
  );

  const row = result.rows[0];
  return {
    totalParties: Number(row?.total_parties ?? 0),
    activeParties: Number(row?.active_parties ?? 0),
    suppliers: Number(row?.suppliers ?? 0),
    customers: Number(row?.customers ?? 0),
    jobWorkClients: Number(row?.job_work_clients ?? 0),
  };
}
