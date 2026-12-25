export type UserRole = "OWNER" | "OPERATOR" | "CASHIER";

export type ItemType =
  | "RAW_SEED"
  | "ADDITIVE"
  | "BULK_OIL"
  | "OIL_CAKE"
  | "SLUDGE"
  | "PACKAGING"
  | "FINISHED_SKU";

export type BaseUnit = "GRAM" | "PIECE";

export interface UserRow {
  id: string;
  name: string;
  phone: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export type PublicUser = Omit<UserRow, "password_hash">;

export interface ItemRow {
  id: string;
  sku: string;
  name: string;
  type: ItemType;
  base_unit: BaseUnit;
  density_grams_per_litre: number | null;
  pack_volume_ml: number | null;
  shelf_life_months: number | null;
  default_price_paise: number;
  hsn_code: string | null;
  gst_rate_bps: number;
  reorder_level_qty: number;
  is_active: boolean;
  created_at: string;
  owned_balance_qty?: number;
  approx_litres?: string | null;
}

export interface ItemInput {
  sku: string;
  name: string;
  type: ItemType;
  base_unit: BaseUnit;
  density_grams_per_litre: number | null;
  pack_volume_ml: number | null;
  shelf_life_months: number | null;
  default_price_paise: number;
  hsn_code: string | null;
  gst_rate_bps: number;
  reorder_level_qty: number;
  is_active: boolean;
}

export interface ItemFilter {
  search?: string;
  type?: ItemType | "ALL";
  status?: "ACTIVE" | "INACTIVE" | "ALL";
}

export interface ItemsSummary {
  totalItems: number;
  activeItems: number;
  rawAndAdditives: number;
  bulkAndByproducts: number;
  packagingItems: number;
  finishedSkus: number;
}

export type PartyRoleFilter = "ALL" | "SUPPLIER" | "CUSTOMER" | "JOB_WORK";

export interface PartyRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  state_code: string;
  gstin: string | null;
  is_supplier: boolean;
  is_customer: boolean;
  is_job_work_client: boolean;
  credit_limit_paise: number;
  is_active: boolean;
  created_at: string;
}

export interface PartyInput {
  name: string;
  phone: string | null;
  address: string | null;
  state_code: string;
  gstin: string | null;
  is_supplier: boolean;
  is_customer: boolean;
  is_job_work_client: boolean;
  credit_limit_paise: number;
  is_active: boolean;
}

export interface PartyFilter {
  search?: string;
  role?: PartyRoleFilter;
  status?: "ACTIVE" | "INACTIVE" | "ALL";
}

export interface PartiesSummary {
  totalParties: number;
  activeParties: number;
  suppliers: number;
  customers: number;
  jobWorkClients: number;
}
