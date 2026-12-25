import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import {
  getInventorySummary,
  listLedgerEntries,
  listLotBalances,
  listStockBalances,
  recordStockIn,
} from "@/modules/inventory/inventory.repo";
import { validateStockInPayload } from "@/modules/inventory/inventory.validation";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const validation = validateStockInPayload(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const created = await recordStockIn(validation.data);
    const [balances, lots, ledger, summary] = await Promise.all([
      listStockBalances(),
      listLotBalances(),
      listLedgerEntries(100),
      getInventorySummary(),
    ]);

    return NextResponse.json(
      { created, balances, lots, ledger, summary },
      { status: 201 }
    );
  } catch (err) {
    console.error("Stock-in error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to record stock-in.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
