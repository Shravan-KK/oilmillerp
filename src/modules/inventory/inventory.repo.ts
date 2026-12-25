import crypto from "node:crypto";
import type { Client } from "pg";
import { isPgUniqueViolation, query, withTransaction } from "@/core/db/client";
import type {
  AdjustmentInput,
  InventorySummary,
  LotBalanceRow,
  LotSourceType,
  OwnershipType,
  SaleOutInput,
  StockBalanceRow,
  StockInInput,
  StockLedgerRow,
  StockTxnType,
} from "./types";

export class InsufficientStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientStockError";
  }
}

export async function listStockBalances(): Promise<StockBalanceRow[]> {
  const result = await query<StockBalanceRow>(
    `SELECT
       v.item_id,
       v.sku,
       v.name,
       v.type,
       v.base_unit,
       v.ownership,
       v.owner_party_id,
       p.name AS owner_party_name,
       v.balance_qty::int AS balance_qty,
       v.approx_litres::text AS approx_litres,
       i.reorder_level_qty
     FROM v_stock_balances v
     JOIN items i ON i.id = v.item_id
     LEFT JOIN parties p ON p.id = v.owner_party_id
     ORDER BY
       (v.balance_qty <= i.reorder_level_qty) DESC,
       v.ownership ASC,
       v.sku ASC`
  );
  return result.rows;
}

export async function listLotBalances(): Promise<LotBalanceRow[]> {
  const result = await query<LotBalanceRow>(
    `SELECT
       vb.lot_id,
       vb.lot_code,
       vb.item_id,
       i.sku,
       i.name AS item_name,
       i.type AS item_type,
       i.base_unit,
       l.source_type,
       vb.ownership,
       vb.owner_party_id,
       p.name AS owner_party_name,
       vb.unit_cost_paise,
       l.moisture_pct::text AS moisture_pct,
       vb.received_or_mfg_at::text AS received_or_mfg_at,
       l.best_before_at::text AS best_before_at,
       vb.balance_qty::int AS balance_qty
     FROM v_lot_balances vb
     JOIN stock_lots l ON l.id = vb.lot_id
     JOIN items i ON i.id = vb.item_id
     LEFT JOIN parties p ON p.id = vb.owner_party_id
     ORDER BY
       (vb.balance_qty > 0) DESC,
       vb.received_or_mfg_at ASC,
       vb.lot_code ASC`
  );
  return result.rows;
}

export async function listLedgerEntries(
  limit = 100,
  txnType?: StockTxnType
): Promise<StockLedgerRow[]> {
  const params: unknown[] = [limit];
  const whereClause = txnType ? `WHERE s.txn_type = $2::stock_txn_type` : "";
  if (txnType) {
    params.push(txnType);
  }

  const result = await query<StockLedgerRow>(
    `SELECT
       s.id,
       s.item_id,
       i.sku,
       i.name AS item_name,
       i.base_unit,
       s.lot_id,
       l.lot_code,
       s.ownership,
       p.name AS owner_party_name,
       s.qty_delta,
       s.txn_type,
       s.ref_type,
       s.ref_id,
       s.note,
       s.created_at::text AS created_at
     FROM stock_ledger s
     JOIN items i ON i.id = s.item_id
     LEFT JOIN stock_lots l ON l.id = s.lot_id
     LEFT JOIN parties p ON p.id = s.owner_party_id
     ${whereClause}
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT $1`,
    params
  );
  return result.rows;
}

export async function getInventorySummary(): Promise<InventorySummary> {
  const [balRes, lotRes] = await Promise.all([
    query<{
      tracked_items: string;
      low_stock_count: string;
      total_bulk_litres: string;
    }>(
      `SELECT
         COUNT(*) AS tracked_items,
         COUNT(*) FILTER (
           WHERE i.reorder_level_qty > 0 AND v.balance_qty <= i.reorder_level_qty
         ) AS low_stock_count,
         COALESCE(SUM(v.approx_litres) FILTER (WHERE v.type = 'BULK_OIL'), 0) AS total_bulk_litres
       FROM v_stock_balances v
       JOIN items i ON i.id = v.item_id`
    ),
    query<{ active_lots: string }>(
      `SELECT COUNT(*) AS active_lots
       FROM v_lot_balances
       WHERE balance_qty > 0`
    ),
  ]);

  const bal = balRes.rows[0];
  const lot = lotRes.rows[0];
  return {
    trackedItems: Number(bal?.tracked_items ?? 0),
    lowStockCount: Number(bal?.low_stock_count ?? 0),
    activeLots: Number(lot?.active_lots ?? 0),
    totalBulkLitres: Number(bal?.total_bulk_litres ?? 0),
  };
}

async function generateNextLotCode(
  client: Client,
  prefix: "LOT-OPEN" | "LOT-PUR"
): Promise<string> {
  const res = await client.query<{ max_seq: number | null }>(
    `SELECT MAX(SUBSTRING(lot_code FROM $1)::INTEGER) AS max_seq
     FROM stock_lots
     WHERE lot_code ~ $2`,
    [`^${prefix}-([0-9]+)$`, `^${prefix}-[0-9]+$`]
  );
  const seq = (res.rows[0]?.max_seq ?? 0) + 1;
  return `${prefix}-${String(seq).padStart(3, "0")}`;
}

/**
 * Reusable transactional helper: creates a traceable stock lot and posts a positive
 * OPENING_BALANCE or PURCHASE_IN ledger row on the provided pg.Client.
 */
export async function postLotStockIn(
  client: Client,
  params: {
    item_id: string;
    source_type: LotSourceType;
    txn_type: Extract<StockTxnType, "OPENING_BALANCE" | "PURCHASE_IN">;
    ref_type: "OPENING_STOCK" | "PURCHASE";
    ref_id?: string;
    ownership: OwnershipType;
    owner_party_id: string | null;
    qty: number;
    unit_cost_paise: number;
    moisture_pct: number | null;
    best_before_at: string | null;
    note: string | null;
  }
): Promise<{ lotId: string; lotCode: string }> {
  // Lock item row to serialize concurrent lot sequencing and stock checks
  const itemCheck = await client.query<{ id: string }>(
    "SELECT id FROM items WHERE id = $1 FOR UPDATE",
    [params.item_id]
  );
  if (itemCheck.rowCount === 0) {
    throw new Error("Item not found.");
  }

  const prefix = params.source_type === "PURCHASE" ? "LOT-PUR" : "LOT-OPEN";
  let lotCode = await generateNextLotCode(client, prefix);

  let lotId: string | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const lotRes = await client.query<{ id: string; lot_code: string }>(
        `INSERT INTO stock_lots (
           lot_code,
           item_id,
           source_type,
           ownership,
           owner_party_id,
           unit_cost_paise,
           moisture_pct,
           best_before_at
         )
         VALUES ($1, $2, $3, $4::ownership_type, $5, $6, $7, $8)
         RETURNING id, lot_code`,
        [
          lotCode,
          params.item_id,
          params.source_type,
          params.ownership,
          params.owner_party_id,
          params.unit_cost_paise,
          params.moisture_pct,
          params.best_before_at,
        ]
      );
      lotId = lotRes.rows[0].id;
      lotCode = lotRes.rows[0].lot_code;
      break;
    } catch (err) {
      if (isPgUniqueViolation(err) && attempt < 4) {
        const currentNum = Number(lotCode.split("-").pop() ?? "0");
        lotCode = `${prefix}-${String(currentNum + 1).padStart(3, "0")}`;
        continue;
      }
      throw err;
    }
  }

  if (!lotId) {
    throw new Error("Failed to allocate unique lot code.");
  }

  await client.query(
    `INSERT INTO stock_ledger (
       item_id,
       lot_id,
       ownership,
       owner_party_id,
       qty_delta,
       txn_type,
       ref_type,
       ref_id,
       note
     )
     VALUES ($1, $2, $3::ownership_type, $4, $5, $6::stock_txn_type, $7, $8, $9)`,
    [
      params.item_id,
      lotId,
      params.ownership,
      params.owner_party_id,
      params.qty,
      params.txn_type,
      params.ref_type,
      params.ref_id ?? lotId,
      params.note,
    ]
  );

  return { lotId, lotCode };
}

/**
 * Reusable transactional helper: deducts stock for a sale (or consumption),
 * using either a specific lot_id or automatic FIFO across available lots.
 */
export async function postFifoStockOut(
  client: Client,
  params: {
    item_id: string;
    ownership: OwnershipType;
    owner_party_id: string | null;
    lot_id: string | null;
    qty: number;
    txn_type?: Extract<StockTxnType, "SALE_OUT" | "PROD_CONSUME" | "PACK_CONSUME">;
    ref_type?: "INVOICE" | "CRUSHING_BATCH" | "BOTTLING_RUN";
    ref_id?: string;
    note: string | null;
  }
): Promise<Array<{ lotId: string; lotCode: string; deductedQty: number }>> {
  const itemCheck = await client.query<{ name: string }>(
    "SELECT name FROM items WHERE id = $1 FOR UPDATE",
    [params.item_id]
  );
  if (itemCheck.rowCount === 0) {
    throw new Error("Item not found.");
  }

  const txnType = params.txn_type ?? "SALE_OUT";
  const refType = params.ref_type ?? "INVOICE";
  const refId = params.ref_id ?? crypto.randomUUID();
  const deductions: Array<{ lotId: string; lotCode: string; deductedQty: number }> = [];

  if (params.lot_id) {
    const lotRes = await client.query<{
      lot_id: string;
      lot_code: string;
      balance_qty: number;
    }>(
      `SELECT lot_id, lot_code, balance_qty::int AS balance_qty
       FROM v_lot_balances
       WHERE lot_id = $1
         AND item_id = $2
         AND ownership = $3::ownership_type
         AND owner_party_id IS NOT DISTINCT FROM $4`,
      [params.lot_id, params.item_id, params.ownership, params.owner_party_id]
    );

    const lot = lotRes.rows[0];
    if (!lot) {
      throw new InsufficientStockError(
        "Selected lot does not match this item or ownership."
      );
    }
    if (lot.balance_qty < params.qty) {
      throw new InsufficientStockError(
        `Insufficient stock in ${lot.lot_code}: available ${lot.balance_qty}, requested ${params.qty}.`
      );
    }

    await client.query(
      `INSERT INTO stock_ledger (
         item_id, lot_id, ownership, owner_party_id, qty_delta, txn_type, ref_type, ref_id, note
       )
       VALUES ($1, $2, $3::ownership_type, $4, $5, $6::stock_txn_type, $7, $8, $9)`,
      [
        params.item_id,
        lot.lot_id,
        params.ownership,
        params.owner_party_id,
        -params.qty,
        txnType,
        refType,
        refId,
        params.note,
      ]
    );

    deductions.push({
      lotId: lot.lot_id,
      lotCode: lot.lot_code,
      deductedQty: params.qty,
    });
    return deductions;
  }

  // Automatic FIFO across positive lots
  const lotsRes = await client.query<{
    lot_id: string;
    lot_code: string;
    balance_qty: number;
  }>(
    `SELECT lot_id, lot_code, balance_qty::int AS balance_qty
     FROM v_lot_balances
     WHERE item_id = $1
       AND ownership = $2::ownership_type
       AND owner_party_id IS NOT DISTINCT FROM $3
       AND balance_qty > 0
     ORDER BY received_or_mfg_at ASC, lot_code ASC`,
    [params.item_id, params.ownership, params.owner_party_id]
  );

  const totalAvailable = lotsRes.rows.reduce(
    (sum, row) => sum + row.balance_qty,
    0
  );
  if (totalAvailable < params.qty) {
    throw new InsufficientStockError(
      `Insufficient stock for "${itemCheck.rows[0].name}": available ${totalAvailable}, requested ${params.qty}.`
    );
  }

  let remaining = params.qty;
  for (const lot of lotsRes.rows) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, lot.balance_qty);

    await client.query(
      `INSERT INTO stock_ledger (
         item_id, lot_id, ownership, owner_party_id, qty_delta, txn_type, ref_type, ref_id, note
       )
       VALUES ($1, $2, $3::ownership_type, $4, $5, $6::stock_txn_type, $7, $8, $9)`,
      [
        params.item_id,
        lot.lot_id,
        params.ownership,
        params.owner_party_id,
        -take,
        txnType,
        refType,
        refId,
        params.note,
      ]
    );

    deductions.push({
      lotId: lot.lot_id,
      lotCode: lot.lot_code,
      deductedQty: take,
    });
    remaining -= take;
  }

  return deductions;
}

export async function recordStockIn(
  input: StockInInput
): Promise<{ lotId: string; lotCode: string }> {
  return withTransaction((client) =>
    postLotStockIn(client, {
      item_id: input.item_id,
      source_type: input.mode === "PURCHASE" ? "PURCHASE" : "OPENING_STOCK",
      txn_type: input.mode === "PURCHASE" ? "PURCHASE_IN" : "OPENING_BALANCE",
      ref_type: input.mode === "PURCHASE" ? "PURCHASE" : "OPENING_STOCK",
      ownership: input.ownership,
      owner_party_id: input.owner_party_id,
      qty: input.qty,
      unit_cost_paise: input.unit_cost_paise,
      moisture_pct: input.moisture_pct,
      best_before_at: input.best_before_at,
      note: input.note,
    })
  );
}

export async function recordSaleOut(
  input: SaleOutInput
): Promise<Array<{ lotId: string; lotCode: string; deductedQty: number }>> {
  return withTransaction((client) =>
    postFifoStockOut(client, {
      item_id: input.item_id,
      ownership: input.ownership,
      owner_party_id: input.owner_party_id,
      lot_id: input.lot_id,
      qty: input.qty,
      txn_type: "SALE_OUT",
      ref_type: "INVOICE",
      note: input.note,
    })
  );
}

export async function recordStockAdjustment(
  input: AdjustmentInput
): Promise<void> {
  return withTransaction(async (client) => {
    const itemCheck = await client.query<{ name: string }>(
      "SELECT name FROM items WHERE id = $1 FOR UPDATE",
      [input.item_id]
    );
    if (itemCheck.rowCount === 0) {
      throw new Error("Item not found.");
    }

    if (input.qty_delta < 0) {
      const needed = Math.abs(input.qty_delta);
      if (input.lot_id) {
        const lotRes = await client.query<{
          lot_code: string;
          balance_qty: number;
        }>(
          `SELECT lot_code, balance_qty::int AS balance_qty
           FROM v_lot_balances
           WHERE lot_id = $1 AND item_id = $2`,
          [input.lot_id, input.item_id]
        );
        const lot = lotRes.rows[0];
        if (!lot) {
          throw new InsufficientStockError("Selected lot not found for this item.");
        }
        if (lot.balance_qty < needed) {
          throw new InsufficientStockError(
            `Cannot deduct ${needed} from ${lot.lot_code}; only ${lot.balance_qty} available.`
          );
        }
      } else {
        const balRes = await client.query<{ balance_qty: number }>(
          `SELECT COALESCE(balance_qty, 0)::int AS balance_qty
           FROM v_stock_balances
           WHERE item_id = $1
             AND ownership = $2::ownership_type
             AND owner_party_id IS NOT DISTINCT FROM $3`,
          [input.item_id, input.ownership, input.owner_party_id]
        );
        const avail = balRes.rows[0]?.balance_qty ?? 0;
        if (avail < needed) {
          throw new InsufficientStockError(
            `Cannot deduct ${needed} from "${itemCheck.rows[0].name}"; only ${avail} available.`
          );
        }
      }
    }

    await client.query(
      `INSERT INTO stock_ledger (
         item_id, lot_id, ownership, owner_party_id, qty_delta, txn_type, ref_type, ref_id, note
       )
       VALUES ($1, $2, $3::ownership_type, $4, $5, 'ADJUSTMENT', 'RECON', $6, $7)`,
      [
        input.item_id,
        input.lot_id,
        input.ownership,
        input.owner_party_id,
        input.qty_delta,
        crypto.randomUUID(),
        input.note,
      ]
    );
  });
}
