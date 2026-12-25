import { createClient, isPgUniqueViolation, query } from "@/core/db/client";
import { SKU_PREFIX_BY_TYPE, type CreateItemInput } from "./items.validation";
import type { ItemFilter, ItemInput, ItemRow, ItemsSummary, ItemType } from "./types";

const ITEM_COLUMNS = `
  id,
  sku,
  name,
  type,
  base_unit,
  density_grams_per_litre,
  pack_volume_ml,
  shelf_life_months,
  default_price_paise,
  hsn_code,
  gst_rate_bps,
  reorder_level_qty,
  is_active,
  created_at::text
`;

/**
 * Lists inventory catalog items directly from the `items` table with optional filters.
 */
export async function listItems(filter: ItemFilter = {}): Promise<ItemRow[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filter.search && filter.search.trim().length > 0) {
    params.push(`%${filter.search.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(i.name ILIKE $${idx} OR i.sku ILIKE $${idx} OR COALESCE(i.hsn_code, '') ILIKE $${idx})`
    );
  }

  if (filter.type && filter.type !== "ALL") {
    params.push(filter.type);
    conditions.push(`i.type = $${params.length}::item_type`);
  }

  if (filter.status === "ACTIVE") {
    conditions.push("i.is_active = TRUE");
  } else if (filter.status === "INACTIVE") {
    conditions.push("i.is_active = FALSE");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const result = await query<ItemRow>(
    `WITH owned_stock AS (
       SELECT
         item_id,
         COALESCE(SUM(balance_qty), 0)::int AS owned_balance_qty,
         MAX(approx_litres)::text AS approx_litres
       FROM v_stock_balances
       WHERE ownership = 'OWNED'
       GROUP BY item_id
     )
     SELECT
       i.id,
       i.sku,
       i.name,
       i.type,
       i.base_unit,
       i.density_grams_per_litre,
       i.pack_volume_ml,
       i.shelf_life_months,
       i.default_price_paise,
       i.hsn_code,
       i.gst_rate_bps,
       i.reorder_level_qty,
       i.is_active,
       i.created_at::text,
       COALESCE(os.owned_balance_qty, 0) AS owned_balance_qty,
       os.approx_litres
     FROM items i
     LEFT JOIN owned_stock os ON os.item_id = i.id
     ${whereClause}
     ORDER BY
       i.is_active DESC,
       CASE i.type
         WHEN 'FINISHED_SKU' THEN 1
         WHEN 'BULK_OIL' THEN 2
         WHEN 'RAW_SEED' THEN 3
         WHEN 'ADDITIVE' THEN 4
         WHEN 'OIL_CAKE' THEN 5
         WHEN 'SLUDGE' THEN 6
         WHEN 'PACKAGING' THEN 7
       END,
       i.sku ASC`,
    params
  );

  return result.rows;
}

async function getNextSequenceForPrefix(
  prefix: string,
  runQuery: <T extends import("pg").QueryResultRow>(
    sql: string,
    params: unknown[]
  ) => Promise<import("pg").QueryResult<T>>
): Promise<number> {
  const result = await runQuery<{ max_seq: number | null }>(
    `SELECT MAX(SUBSTRING(sku FROM $1)::INTEGER) AS max_seq
     FROM items
     WHERE sku ~ $2`,
    [`^${prefix}-([0-9]+)$`, `^${prefix}-[0-9]+$`]
  );
  return (result.rows[0]?.max_seq ?? 0) + 1;
}

function formatGeneratedSku(prefix: string, seq: number): string {
  return `${prefix}-${String(seq).padStart(3, "0")}`;
}

/**
 * Inserts a new item row into `items`, auto-generating an uppercase SKU if omitted.
 */
export async function createItem(input: CreateItemInput): Promise<ItemRow> {
  const client = createClient();
  await client.connect();

  try {
    const prefix = SKU_PREFIX_BY_TYPE[input.type as ItemType];
    let nextSeq = input.sku
      ? 0
      : await getNextSequenceForPrefix(prefix, (sql, params) =>
          client.query(sql, params)
        );

    for (let attempt = 0; attempt < 5; attempt++) {
      const sku = input.sku || formatGeneratedSku(prefix, nextSeq + attempt);
      try {
        const result = await client.query<ItemRow>(
          `INSERT INTO items (
             sku,
             name,
             type,
             base_unit,
             density_grams_per_litre,
             pack_volume_ml,
             shelf_life_months,
             default_price_paise,
             hsn_code,
             gst_rate_bps,
             reorder_level_qty,
             is_active
           )
           VALUES ($1, $2, $3::item_type, $4::base_unit, $5, $6, $7, $8, $9, $10, $11, $12)
           RETURNING ${ITEM_COLUMNS}`,
          [
            sku,
            input.name,
            input.type,
            input.base_unit,
            input.density_grams_per_litre,
            input.pack_volume_ml,
            input.shelf_life_months,
            input.default_price_paise,
            input.hsn_code,
            input.gst_rate_bps,
            input.reorder_level_qty,
            input.is_active,
          ]
        );
        return result.rows[0];
      } catch (err) {
        if (!input.sku && isPgUniqueViolation(err) && attempt < 4) {
          nextSeq += 1;
          continue;
        }
        throw err;
      }
    }

    throw new Error("Could not allocate a unique SKU.");
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * Updates an existing item row in `items` and returns it, or null if not found.
 */
export async function updateItem(
  id: string,
  input: ItemInput
): Promise<ItemRow | null> {
  const result = await query<ItemRow>(
    `UPDATE items
     SET
       sku = $2,
       name = $3,
       type = $4::item_type,
       base_unit = $5::base_unit,
       density_grams_per_litre = $6,
       pack_volume_ml = $7,
       shelf_life_months = $8,
       default_price_paise = $9,
       hsn_code = $10,
       gst_rate_bps = $11,
       reorder_level_qty = $12,
       is_active = $13
     WHERE id = $1
     RETURNING ${ITEM_COLUMNS}`,
    [
      id,
      input.sku,
      input.name,
      input.type,
      input.base_unit,
      input.density_grams_per_litre,
      input.pack_volume_ml,
      input.shelf_life_months,
      input.default_price_paise,
      input.hsn_code,
      input.gst_rate_bps,
      input.reorder_level_qty,
      input.is_active,
    ]
  );

  return result.rows[0] ?? null;
}

/**
 * Soft-toggles an item's `is_active` flag (never hard-deletes).
 */
export async function setItemActive(
  id: string,
  isActive: boolean
): Promise<ItemRow | null> {
  const result = await query<ItemRow>(
    `UPDATE items
     SET is_active = $2
     WHERE id = $1
     RETURNING ${ITEM_COLUMNS}`,
    [id, isActive]
  );

  return result.rows[0] ?? null;
}

/**
 * Computes catalog-level KPI counts from `items`.
 */
export async function getItemsSummary(): Promise<ItemsSummary> {
  const result = await query<{
    total_items: string;
    active_items: string;
    raw_and_additives: string;
    bulk_and_byproducts: string;
    packaging_items: string;
    finished_skus: string;
  }>(
    `SELECT
       COUNT(*) AS total_items,
       COUNT(*) FILTER (WHERE is_active) AS active_items,
       COUNT(*) FILTER (WHERE is_active AND type IN ('RAW_SEED', 'ADDITIVE')) AS raw_and_additives,
       COUNT(*) FILTER (WHERE is_active AND type IN ('BULK_OIL', 'OIL_CAKE', 'SLUDGE')) AS bulk_and_byproducts,
       COUNT(*) FILTER (WHERE is_active AND type = 'PACKAGING') AS packaging_items,
       COUNT(*) FILTER (WHERE is_active AND type = 'FINISHED_SKU') AS finished_skus
     FROM items`
  );

  const row = result.rows[0];
  return {
    totalItems: Number(row?.total_items ?? 0),
    activeItems: Number(row?.active_items ?? 0),
    rawAndAdditives: Number(row?.raw_and_additives ?? 0),
    bulkAndByproducts: Number(row?.bulk_and_byproducts ?? 0),
    packagingItems: Number(row?.packaging_items ?? 0),
    finishedSkus: Number(row?.finished_skus ?? 0),
  };
}
