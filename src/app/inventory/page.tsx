import { redirect } from "next/navigation";
import { Database } from "lucide-react";
import { getCurrentUser } from "@/core/auth/session";
import { InventoryLedgerView } from "@/modules/inventory/components/InventoryLedgerView";
import {
  getInventorySummary,
  listLedgerEntries,
  listLotBalances,
  listStockBalances,
} from "@/modules/inventory/inventory.repo";
import { listItems } from "@/modules/kernel/items.repo";
import { listParties } from "@/modules/kernel/parties.repo";

export const dynamic = "force-dynamic";

type InventoryTab = "BALANCES" | "LOTS" | "LEDGER" | "ITEMS";

function resolveInitialTab(tabParam?: string): InventoryTab {
  switch (tabParam?.toLowerCase()) {
    case "lots":
      return "LOTS";
    case "ledger":
      return "LEDGER";
    case "items":
      return "ITEMS";
    default:
      return "BALANCES";
  }
}

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; lowStock?: string }>;
}) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#faf8f3] px-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-xs">
          <Database className="mx-auto h-9 w-9 text-red-500" />
          <h1 className="mt-3 text-lg font-semibold text-stone-900">
            PostgreSQL Connection Required
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Unable to connect to PostgreSQL. Verify{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs">
              DATABASE_URL
            </code>{" "}
            in{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs">
              .env.local
            </code>
            .
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const initialTab = resolveInitialTab(resolvedParams.tab);
  const initialLowStockOnly = resolvedParams.lowStock === "1";

  const [items, parties, balances, lots, ledger, summary] = await Promise.all([
    listItems(),
    listParties({ status: "ACTIVE" }),
    listStockBalances(),
    listLotBalances(),
    listLedgerEntries(100),
    getInventorySummary(),
  ]);

  return (
    <InventoryLedgerView
      user={user}
      initialItems={items}
      parties={parties}
      initialBalances={balances}
      initialLots={lots}
      initialLedger={ledger}
      initialSummary={summary}
      initialTab={initialTab}
      initialLowStockOnly={initialLowStockOnly}
    />
  );
}
