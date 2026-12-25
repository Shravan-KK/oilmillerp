import type { BaseUnit, ItemType } from "@/modules/kernel/types";

export type OwnershipType = "OWNED" | "JOB_WORK";

export type LotSourceType =
  | "PURCHASE"
  | "PRODUCTION"
  | "BOTTLING"
  | "OPENING_STOCK";

export type StockTxnType =
  | "OPENING_BALANCE"
  | "PURCHASE_IN"
  | "PROD_CONSUME"
  | "PROD_OUTPUT"
  | "PROCESS_LOSS"
  | "PACK_CONSUME"
  | "PACK_OUTPUT"
  | "SALE_OUT"
  | "RETURN_IN"
  | "ADJUSTMENT"
  | "REVERSAL";

export interface StockBalanceRow {
  item_id: string;
  sku: string;
  name: string;
  type: ItemType;
  base_unit: BaseUnit;
  ownership: OwnershipType;
  owner_party_id: string | null;
  owner_party_name: string | null;
  balance_qty: number;
  approx_litres: string | null;
  reorder_level_qty: number;
}

export interface LotBalanceRow {
  lot_id: string;
  lot_code: string;
  item_id: string;
  sku: string;
  item_name: string;
  item_type: ItemType;
  base_unit: BaseUnit;
  source_type: LotSourceType;
  ownership: OwnershipType;
  owner_party_id: string | null;
  owner_party_name: string | null;
  unit_cost_paise: number;
  moisture_pct: string | null;
  received_or_mfg_at: string;
  best_before_at: string | null;
  balance_qty: number;
}

export interface StockLedgerRow {
  id: string;
  item_id: string;
  sku: string;
  item_name: string;
  base_unit: BaseUnit;
  lot_id: string | null;
  lot_code: string | null;
  ownership: OwnershipType;
  owner_party_name: string | null;
  qty_delta: number;
  txn_type: StockTxnType;
  ref_type: string;
  ref_id: string;
  note: string | null;
  created_at: string;
}

export interface InventorySummary {
  trackedItems: number;
  lowStockCount: number;
  activeLots: number;
  totalBulkLitres: number;
}

export interface StockInInput {
  mode: "OPENING_STOCK" | "PURCHASE";
  item_id: string;
  ownership: OwnershipType;
  owner_party_id: string | null;
  qty: number;
  unit_cost_paise: number;
  moisture_pct: number | null;
  best_before_at: string | null;
  note: string | null;
}

export interface SaleOutInput {
  item_id: string;
  ownership: OwnershipType;
  owner_party_id: string | null;
  lot_id: string | null;
  qty: number;
  note: string | null;
}

export interface AdjustmentInput {
  item_id: string;
  ownership: OwnershipType;
  owner_party_id: string | null;
  lot_id: string | null;
  qty_delta: number;
  note: string;
}
