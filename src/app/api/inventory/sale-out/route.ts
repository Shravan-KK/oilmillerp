import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import {
  InsufficientStockError,
  getInventorySummary,
  listLedgerEntries,
  listLotBalances,
  listStockBalances,
  recordSaleOut,
} from "@/modules/inventory/inventory.repo";
import { validateSaleOutPayload } from "@/modules/inventory/inventory.validation";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const validation = validateSaleOutPayload(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const deductions = await recordSaleOut(validation.data);
    const [balances, lots, ledger, summary] = await Promise.all([
      listStockBalances(),
      listLotBalances(),
      listLedgerEntries(100),
      getInventorySummary(),
    ]);

    return NextResponse.json(
      { deductions, balances, lots, ledger, summary },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("Sale-out error:", err);
    return NextResponse.json(
      { error: "Failed to record stock sale-out." },
      { status: 503 }
    );
  }
}
