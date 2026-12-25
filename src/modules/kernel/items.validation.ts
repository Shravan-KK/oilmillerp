import type { BaseUnit, ItemInput, ItemType } from "./types";

export const ITEM_TYPES: readonly ItemType[] = [
  "RAW_SEED",
  "ADDITIVE",
  "BULK_OIL",
  "OIL_CAKE",
  "SLUDGE",
  "PACKAGING",
  "FINISHED_SKU",
];

export const BASE_UNITS: readonly BaseUnit[] = ["GRAM", "PIECE"];

export const DEFAULT_UNIT_BY_TYPE: Record<ItemType, BaseUnit> = {
  RAW_SEED: "GRAM",
  ADDITIVE: "GRAM",
  BULK_OIL: "GRAM",
  OIL_CAKE: "GRAM",
  SLUDGE: "GRAM",
  PACKAGING: "PIECE",
  FINISHED_SKU: "PIECE",
};

export const SKU_PREFIX_BY_TYPE: Record<ItemType, string> = {
  RAW_SEED: "SEED",
  ADDITIVE: "ADD",
  BULK_OIL: "BULK",
  OIL_CAKE: "CAKE",
  SLUDGE: "SLDG",
  PACKAGING: "PKG",
  FINISHED_SKU: "SKU",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function parseOptionalPositiveInt(
  value: unknown,
  fieldLabel: string
): { value: number | null; error?: string } {
  if (value === null || value === undefined || value === "") {
    return { value: null };
  }
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    return {
      value: null,
      error: `${fieldLabel} must be a whole number greater than 0.`,
    };
  }
  return { value: num };
}

function parseNonNegativeInt(
  value: unknown,
  fieldLabel: string
): { value: number; error?: string } {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(num) || num < 0) {
    return {
      value: 0,
      error: `${fieldLabel} must be a whole number 0 or greater.`,
    };
  }
  return { value: num };
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type CreateItemInput = Omit<ItemInput, "sku"> & { sku?: string };

/**
 * Validates and normalizes an item create/update payload to match PostgreSQL constraints.
 * When requireSku is false (on create), the server auto-generates the SKU.
 */
export function validateItemPayload(
  raw: unknown,
  options: { requireSku: false }
): ValidationResult<CreateItemInput>;
export function validateItemPayload(
  raw: unknown,
  options?: { requireSku?: true }
): ValidationResult<ItemInput>;
export function validateItemPayload(
  raw: unknown,
  options: { requireSku?: boolean } = {}
): ValidationResult<ItemInput | CreateItemInput> {
  const requireSku = options.requireSku ?? true;

  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }

  const body = raw as Record<string, unknown>;

  const rawSku = typeof body.sku === "string" ? body.sku.trim().toUpperCase() : "";
  if (requireSku && !rawSku) {
    return { ok: false, error: "SKU is required." };
  }
  if (rawSku && (rawSku.length > 48 || /\s/.test(rawSku))) {
    return {
      ok: false,
      error: "SKU must be at most 48 characters with no spaces (e.g., SKU-GNO-1000).",
    };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return { ok: false, error: "Item name is required." };
  }

  const type = body.type as ItemType;
  if (!ITEM_TYPES.includes(type)) {
    return { ok: false, error: "Invalid item type." };
  }

  const baseUnit = body.base_unit as BaseUnit;
  if (!BASE_UNITS.includes(baseUnit)) {
    return { ok: false, error: "Base unit must be GRAM or PIECE." };
  }

  const density = parseOptionalPositiveInt(
    body.density_grams_per_litre,
    "Density (g/L)"
  );
  if (density.error) return { ok: false, error: density.error };

  const packVolume = parseOptionalPositiveInt(
    body.pack_volume_ml,
    "Pack volume (ml)"
  );
  if (packVolume.error) return { ok: false, error: packVolume.error };

  const shelfLife = parseOptionalPositiveInt(
    body.shelf_life_months,
    "Shelf life (months)"
  );
  if (shelfLife.error) return { ok: false, error: shelfLife.error };

  const defaultPrice = parseNonNegativeInt(
    body.default_price_paise ?? 0,
    "Default price (paise)"
  );
  if (defaultPrice.error) return { ok: false, error: defaultPrice.error };

  const gstRate = parseNonNegativeInt(
    body.gst_rate_bps ?? 0,
    "GST rate (bps)"
  );
  if (gstRate.error) return { ok: false, error: gstRate.error };
  if (gstRate.value > 10000) {
    return { ok: false, error: "GST rate must be between 0% and 100%." };
  }

  const reorderQty = parseNonNegativeInt(
    body.reorder_level_qty ?? 0,
    "Reorder level"
  );
  if (reorderQty.error) return { ok: false, error: reorderQty.error };

  const rawHsn = typeof body.hsn_code === "string" ? body.hsn_code.trim() : "";
  const hsnCode = rawHsn.length > 0 ? rawHsn : null;

  const isActive =
    typeof body.is_active === "boolean" ? body.is_active : true;

  return {
    ok: true,
    data: {
      ...(rawSku ? { sku: rawSku } : {}),
      name,
      type,
      base_unit: baseUnit,
      density_grams_per_litre: density.value,
      pack_volume_ml: packVolume.value,
      shelf_life_months: shelfLife.value,
      default_price_paise: defaultPrice.value,
      hsn_code: hsnCode,
      gst_rate_bps: gstRate.value,
      reorder_level_qty: reorderQty.value,
      is_active: isActive,
    },
  };
}
