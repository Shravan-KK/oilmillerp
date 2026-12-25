import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import {
  getInventorySummary,
  listLedgerEntries,
  listLotBalances,
  listStockBalances,
} from "@/modules/inventory/inventory.repo";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [balances, lots, ledger, summary] = await Promise.all([
      listStockBalances(),
      listLotBalances(),
      listLedgerEntries(100),
      getInventorySummary(),
    ]);

    return NextResponse.json(
      { balances, lots, ledger, summary },
      { status: 200 }
    );
  } catch (err) {
    console.error("Inventory fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load inventory from PostgreSQL." },
      { status: 503 }
    );
  }
}
