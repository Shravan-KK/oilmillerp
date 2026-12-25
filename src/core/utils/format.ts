import type { BaseUnit, ItemType, UserRole } from "@/modules/kernel/types";

/**
 * Formats an integer amount in paise as Indian Rupees (e.g., 32500 -> "₹325.00").
 */
export function formatPaiseToINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Formats GST rate in basis points (e.g., 500 -> "5.00%", 0 -> "0%").
 */
export function formatBpsToPercent(bps: number): string {
  if (bps === 0) return "0%";
  const pct = bps / 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(2)}%`;
}

/**
 * Formats integer base quantity (grams or pieces) into a human-friendly unit string.
 */
export function formatBaseQty(qty: number, baseUnit: BaseUnit): string {
  if (baseUnit === "PIECE") {
    return `${qty.toLocaleString("en-IN")} pcs`;
  }
  if (qty >= 1000) {
    const kg = qty / 1000;
    const formatted = Number.isInteger(kg) ? kg.toLocaleString("en-IN") : kg.toFixed(2);
    return `${formatted} kg`;
  }
  return `${qty.toLocaleString("en-IN")} g`;
}

/**
 * Formats pack volume in millilitres (e.g., 1000 -> "1 L", 500 -> "500 ml").
 */
export function formatPackVolume(ml: number | null): string {
  if (ml === null) return "—";
  if (ml >= 1000 && ml % 1000 === 0) {
    return `${ml / 1000} L`;
  }
  if (ml >= 1000) {
    return `${(ml / 1000).toFixed(2)} L`;
  }
  return `${ml} ml`;
}

export const ITEM_TYPE_META: Record<
  ItemType,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  RAW_SEED: {
    label: "Raw Seed",
    shortLabel: "Raw Seed",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
  },
  ADDITIVE: {
    label: "Additive",
    shortLabel: "Additive",
    badgeClass: "bg-orange-100 text-orange-900 border-orange-300",
  },
  BULK_OIL: {
    label: "Bulk Oil",
    shortLabel: "Bulk Oil",
    badgeClass: "bg-yellow-100 text-yellow-900 border-yellow-300",
  },
  OIL_CAKE: {
    label: "Oil Cake (Punnakku)",
    shortLabel: "Oil Cake",
    badgeClass: "bg-stone-200 text-stone-800 border-stone-300",
  },
  SLUDGE: {
    label: "Sludge / Foots",
    shortLabel: "Sludge",
    badgeClass: "bg-zinc-200 text-zinc-800 border-zinc-300",
  },
  PACKAGING: {
    label: "Packaging",
    shortLabel: "Packaging",
    badgeClass: "bg-sky-100 text-sky-900 border-sky-300",
  },
  FINISHED_SKU: {
    label: "Finished SKU",
    shortLabel: "Finished SKU",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  OWNER: "Mill Owner",
  OPERATOR: "Chekku Operator",
  CASHIER: "POS Cashier",
};
