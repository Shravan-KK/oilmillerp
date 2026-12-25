import type { ValidationResult } from "./items.validation";
import type { PartyInput } from "./types";

export const INDIAN_STATE_CODES: ReadonlyArray<{ code: string; name: string }> = [
  { code: "33", name: "33 — Tamil Nadu" },
  { code: "32", name: "32 — Kerala" },
  { code: "29", name: "29 — Karnataka" },
  { code: "37", name: "37 — Andhra Pradesh" },
  { code: "36", name: "36 — Telangana" },
  { code: "34", name: "34 — Puducherry" },
  { code: "27", name: "27 — Maharashtra" },
  { code: "24", name: "24 — Gujarat" },
  { code: "07", name: "07 — Delhi" },
];

const STATE_CODE_REGEX = /^[0-9]{2}$/;
const GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

/**
 * Validates and normalizes a party create/update payload for PostgreSQL `parties`.
 */
export function validatePartyPayload(raw: unknown): ValidationResult<PartyInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }

  const body = raw as Record<string, unknown>;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return { ok: false, error: "Party name is required." };
  }

  const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
  const phone = rawPhone.length > 0 ? rawPhone : null;

  const rawAddress = typeof body.address === "string" ? body.address.trim() : "";
  const address = rawAddress.length > 0 ? rawAddress : null;

  const stateCode =
    typeof body.state_code === "string" && body.state_code.trim().length > 0
      ? body.state_code.trim()
      : "33";
  if (!STATE_CODE_REGEX.test(stateCode)) {
    return {
      ok: false,
      error: "State code must be a 2-digit GST state code (e.g., 33 for Tamil Nadu).",
    };
  }

  const rawGstin =
    typeof body.gstin === "string" ? body.gstin.trim().toUpperCase() : "";
  const gstin = rawGstin.length > 0 ? rawGstin : null;
  if (gstin && !GSTIN_REGEX.test(gstin)) {
    return {
      ok: false,
      error: "GSTIN must be a valid 15-character GSTIN (e.g., 33AABCP1234A1Z5).",
    };
  }

  const isSupplier = Boolean(body.is_supplier);
  const isCustomer = Boolean(body.is_customer);
  const isJobWorkClient = Boolean(body.is_job_work_client);

  if (!isSupplier && !isCustomer && !isJobWorkClient) {
    return {
      ok: false,
      error:
        "Select at least one party role (Supplier, Customer, or Job-Work Client).",
    };
  }

  const creditLimitRaw = body.credit_limit_paise ?? 0;
  const creditLimit =
    typeof creditLimitRaw === "number" ? creditLimitRaw : Number(creditLimitRaw);
  if (!Number.isInteger(creditLimit) || creditLimit < 0) {
    return {
      ok: false,
      error: "Credit limit must be a non-negative amount.",
    };
  }

  const isActive =
    typeof body.is_active === "boolean" ? body.is_active : true;

  return {
    ok: true,
    data: {
      name,
      phone,
      address,
      state_code: stateCode,
      gstin,
      is_supplier: isSupplier,
      is_customer: isCustomer,
      is_job_work_client: isJobWorkClient,
      credit_limit_paise: creditLimit,
      is_active: isActive,
    },
  };
}
