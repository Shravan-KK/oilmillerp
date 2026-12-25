import { isValidUuid, type ValidationResult } from "@/modules/kernel/items.validation";
import type {
  AdjustmentInput,
  OwnershipType,
  SaleOutInput,
  StockInInput,
} from "./types";

function parseOwnership(
  body: Record<string, unknown>
): ValidationResult<{ ownership: OwnershipType; owner_party_id: string | null }> {
  const ownership =
    body.ownership === "JOB_WORK" ? "JOB_WORK" : "OWNED";

  const rawPartyId =
    typeof body.owner_party_id === "string" ? body.owner_party_id.trim() : "";

  if (ownership === "JOB_WORK") {
    if (!rawPartyId || !isValidUuid(rawPartyId)) {
      return {
        ok: false,
        error: "Select the job-work client party for JOB_WORK stock.",
      };
    }
    return {
      ok: true,
      data: { ownership, owner_party_id: rawPartyId },
    };
  }

  return {
    ok: true,
    data: { ownership: "OWNED", owner_party_id: null },
  };
}

export function validateStockInPayload(
  raw: unknown
): ValidationResult<StockInInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }
  const body = raw as Record<string, unknown>;

  const mode = body.mode === "PURCHASE" ? "PURCHASE" : "OPENING_STOCK";
  const itemId = typeof body.item_id === "string" ? body.item_id.trim() : "";
  if (!isValidUuid(itemId)) {
    return { ok: false, error: "Please select a valid item." };
  }

  const ownResult =
    mode === "PURCHASE"
      ? {
          ok: true as const,
          data: { ownership: "OWNED" as const, owner_party_id: null },
        }
      : parseOwnership(body);
  if (!ownResult.ok) return ownResult;

  const qty = typeof body.qty === "number" ? body.qty : Number(body.qty);
  if (!Number.isInteger(qty) || qty <= 0) {
    return { ok: false, error: "Quantity must be a whole number greater than 0." };
  }

  const unitCost =
    typeof body.unit_cost_paise === "number"
      ? body.unit_cost_paise
      : Number(body.unit_cost_paise ?? 0);
  if (!Number.isInteger(unitCost) || unitCost < 0) {
    return { ok: false, error: "Unit cost must be 0 or greater." };
  }

  let moisturePct: number | null = null;
  if (
    body.moisture_pct !== null &&
    body.moisture_pct !== undefined &&
    body.moisture_pct !== ""
  ) {
    const m = Number(body.moisture_pct);
    if (!Number.isFinite(m) || m < 0 || m > 100) {
      return { ok: false, error: "Moisture % must be between 0 and 100." };
    }
    moisturePct = Math.round(m * 100) / 100;
  }

  let bestBeforeAt: string | null = null;
  if (typeof body.best_before_at === "string" && body.best_before_at.trim()) {
    const parsedDate = new Date(body.best_before_at.trim());
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: "Invalid best-before date." };
    }
    bestBeforeAt = parsedDate.toISOString();
  }

  const rawNote = typeof body.note === "string" ? body.note.trim() : "";
  const note = rawNote.length > 0 ? rawNote : null;

  return {
    ok: true,
    data: {
      mode,
      item_id: itemId,
      ownership: ownResult.data.ownership,
      owner_party_id: ownResult.data.owner_party_id,
      qty,
      unit_cost_paise: unitCost,
      moisture_pct: moisturePct,
      best_before_at: bestBeforeAt,
      note,
    },
  };
}

export function validateSaleOutPayload(
  raw: unknown
): ValidationResult<SaleOutInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }
  const body = raw as Record<string, unknown>;

  const itemId = typeof body.item_id === "string" ? body.item_id.trim() : "";
  if (!isValidUuid(itemId)) {
    return { ok: false, error: "Please select a valid item." };
  }

  const ownResult = parseOwnership(body);
  if (!ownResult.ok) return ownResult;

  let lotId: string | null = null;
  if (typeof body.lot_id === "string" && body.lot_id.trim().length > 0) {
    if (!isValidUuid(body.lot_id.trim())) {
      return { ok: false, error: "Invalid lot ID." };
    }
    lotId = body.lot_id.trim();
  }

  const qty = typeof body.qty === "number" ? body.qty : Number(body.qty);
  if (!Number.isInteger(qty) || qty <= 0) {
    return { ok: false, error: "Quantity must be a whole number greater than 0." };
  }

  const rawNote = typeof body.note === "string" ? body.note.trim() : "";
  const note = rawNote.length > 0 ? rawNote : null;

  return {
    ok: true,
    data: {
      item_id: itemId,
      ownership: ownResult.data.ownership,
      owner_party_id: ownResult.data.owner_party_id,
      lot_id: lotId,
      qty,
      note,
    },
  };
}

export function validateAdjustmentPayload(
  raw: unknown
): ValidationResult<AdjustmentInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }
  const body = raw as Record<string, unknown>;

  const itemId = typeof body.item_id === "string" ? body.item_id.trim() : "";
  if (!isValidUuid(itemId)) {
    return { ok: false, error: "Please select a valid item." };
  }

  const ownResult = parseOwnership(body);
  if (!ownResult.ok) return ownResult;

  let lotId: string | null = null;
  if (typeof body.lot_id === "string" && body.lot_id.trim().length > 0) {
    if (!isValidUuid(body.lot_id.trim())) {
      return { ok: false, error: "Invalid lot ID." };
    }
    lotId = body.lot_id.trim();
  }

  const qtyDelta =
    typeof body.qty_delta === "number"
      ? body.qty_delta
      : Number(body.qty_delta);
  if (!Number.isInteger(qtyDelta) || qtyDelta === 0) {
    return {
      ok: false,
      error: "Adjustment quantity must be a non-zero whole number.",
    };
  }

  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (!note) {
    return { ok: false, error: "Please provide a reason/note for the adjustment." };
  }

  return {
    ok: true,
    data: {
      item_id: itemId,
      ownership: ownResult.data.ownership,
      owner_party_id: ownResult.data.owner_party_id,
      lot_id: lotId,
      qty_delta: qtyDelta,
      note,
    },
  };
}
