"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Droplets,
  Gauge,
  History,
  Layers,
  Package,
  ReceiptIndianRupee,
  Sprout,
  Users,
  Wheat,
} from "lucide-react";
import { formatBaseQty } from "@/core/utils/format";
import type { StockLedgerRow, StockTxnType } from "@/modules/inventory/types";
import type {
  ItemRow,
  ItemsSummary,
  PartiesSummary,
  PublicUser,
} from "../types";
import { ErpSidebarLayout } from "./ErpSidebarLayout";

interface MillOverviewDashboardProps {
  user: PublicUser;
  activeItems: ItemRow[];
  itemsSummary: ItemsSummary;
  partiesSummary: PartiesSummary;
  recentSales: StockLedgerRow[];
  recentLedger: StockLedgerRow[];
}

const TXN_BADGE_MAP: Record<StockTxnType, string> = {
  OPENING_BALANCE: "bg-stone-100 text-stone-800 border-stone-300",
  PURCHASE_IN: "bg-emerald-100 text-emerald-900 border-emerald-300",
  PROD_CONSUME: "bg-orange-100 text-orange-900 border-orange-300",
  PROD_OUTPUT: "bg-amber-100 text-amber-900 border-amber-300",
  PROCESS_LOSS: "bg-zinc-200 text-zinc-800 border-zinc-300",
  PACK_CONSUME: "bg-sky-100 text-sky-900 border-sky-300",
  PACK_OUTPUT: "bg-teal-100 text-teal-900 border-teal-300",
  SALE_OUT: "bg-rose-100 text-rose-900 border-rose-300",
  RETURN_IN: "bg-lime-100 text-lime-900 border-lime-300",
  ADJUSTMENT: "bg-indigo-100 text-indigo-900 border-indigo-300",
  REVERSAL: "bg-red-100 text-red-900 border-red-300",
};

function getItemStockStatus(item: ItemRow): "OUT" | "LOW" | "HEALTHY" {
  const qty = item.owned_balance_qty ?? 0;
  if (item.reorder_level_qty > 0 && qty <= 0) return "OUT";
  if (item.reorder_level_qty > 0 && qty <= item.reorder_level_qty) return "LOW";
  return "HEALTHY";
}

function formatWeightKgNumber(grams: number): string {
  const kg = grams / 1000;
  return Number.isInteger(kg)
    ? kg.toLocaleString("en-IN")
    : kg.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

interface SummaryKpiCardProps {
  href: string;
  value: string;
  label: string;
  sublabel: string;
  accentClass: string;
  iconBgClass: string;
  icon: React.ReactNode;
}

function SummaryKpiCard({
  href,
  value,
  label,
  sublabel,
  accentClass,
  iconBgClass,
  icon,
}: SummaryKpiCardProps) {
  return (
    <Link
      href={href}
      className={`group flex items-center gap-3.5 rounded-xl border border-stone-200 border-l-4 bg-white px-4 py-4 shadow-2xs transition hover:border-stone-300 hover:shadow-sm ${accentClass}`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBgClass}`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold tracking-tight tabular-nums text-stone-900">
          {value}
        </p>
        <p className="truncate text-xs font-semibold text-stone-700">{label}</p>
        <p className="truncate text-[11px] text-stone-400">{sublabel}</p>
      </div>
    </Link>
  );
}

export function MillOverviewDashboard({
  user,
  activeItems,
  itemsSummary,
  partiesSummary,
  recentSales,
  recentLedger,
}: MillOverviewDashboardProps) {
  const metrics = useMemo(() => {
    const rawSeeds = activeItems.filter((i) => i.type === "RAW_SEED");
    const bulkOils = activeItems.filter((i) => i.type === "BULK_OIL");
    const oilCakes = activeItems.filter((i) => i.type === "OIL_CAKE");
    const packaging = activeItems.filter((i) => i.type === "PACKAGING");
    const finishedSkus = activeItems.filter((i) => i.type === "FINISHED_SKU");

    const totalSeedGrams = rawSeeds.reduce(
      (sum, i) => sum + (i.owned_balance_qty ?? 0),
      0
    );
    const totalBulkLitres = bulkOils.reduce(
      (sum, i) => sum + Number(i.approx_litres ?? 0),
      0
    );
    const totalCakeGrams = oilCakes.reduce(
      (sum, i) => sum + (i.owned_balance_qty ?? 0),
      0
    );
    const totalBottles = packaging.reduce(
      (sum, i) => sum + (i.owned_balance_qty ?? 0),
      0
    );
    const totalFinishedSkus = finishedSkus.reduce(
      (sum, i) => sum + (i.owned_balance_qty ?? 0),
      0
    );

    const lowStockItems = activeItems
      .filter((i) => getItemStockStatus(i) !== "HEALTHY")
      .sort((a, b) => {
        const aOut = (a.owned_balance_qty ?? 0) <= 0 ? 0 : 1;
        const bOut = (b.owned_balance_qty ?? 0) <= 0 ? 0 : 1;
        if (aOut !== bOut) return aOut - bOut;
        return a.sku.localeCompare(b.sku);
      });

    return {
      totalSeedGrams,
      totalBulkLitres,
      totalCakeGrams,
      totalBottles,
      totalFinishedSkus,
      lowStockItems,
    };
  }, [activeItems]);

  return (
    <ErpSidebarLayout user={user}>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gauge className="h-5 w-5 text-amber-700" />
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-stone-900">
                Dashboard
              </h2>
              <p className="text-xs text-stone-500">
                Overall mill health, alerts & recent sales activity
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/inventory"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#241b13] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#36281c]"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Open Inventory</span>
            </Link>
            <Link
              href="/parties"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-2xs transition hover:border-amber-500"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Parties ({partiesSummary.activeParties})</span>
            </Link>
          </div>
        </div>

        {/* High-Level Overall KPI Grid (6 Aggregate Cards) */}
        <section
          aria-label="Overall mill metrics"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <SummaryKpiCard
            href="/inventory"
            value={formatWeightKgNumber(metrics.totalSeedGrams)}
            label="Total Raw Seeds (kg)"
            sublabel="Across all seed varieties"
            accentClass="border-l-amber-600"
            iconBgClass="bg-amber-50 text-amber-700"
            icon={<Sprout className="h-5 w-5" />}
          />

          <SummaryKpiCard
            href="/inventory"
            value={metrics.totalBulkLitres.toLocaleString("en-IN", {
              maximumFractionDigits: 1,
            })}
            label="Total Bulk Oil (ltr)"
            sublabel="Settled oil in tanks & drums"
            accentClass="border-l-yellow-500"
            iconBgClass="bg-yellow-50 text-yellow-700"
            icon={<Droplets className="h-5 w-5" />}
          />

          <SummaryKpiCard
            href="/inventory"
            value={formatWeightKgNumber(metrics.totalCakeGrams)}
            label="Total Oil Cake (kg)"
            sublabel="Punnakku / khali stock"
            accentClass="border-l-stone-500"
            iconBgClass="bg-stone-100 text-stone-700"
            icon={<Wheat className="h-5 w-5" />}
          />

          <SummaryKpiCard
            href="/inventory"
            value={metrics.totalBottles.toLocaleString("en-IN")}
            label="Empty Bottles & Pkg (pcs)"
            sublabel="500ml, 1L, 2L, 5L & tins"
            accentClass="border-l-sky-600"
            iconBgClass="bg-sky-50 text-sky-700"
            icon={<Package className="h-5 w-5" />}
          />

          <SummaryKpiCard
            href="/inventory"
            value={metrics.totalFinishedSkus.toLocaleString("en-IN")}
            label="Finished Retail SKUs (pcs)"
            sublabel={`${itemsSummary.activeItems} active items in catalog`}
            accentClass="border-l-emerald-600"
            iconBgClass="bg-emerald-50 text-emerald-700"
            icon={<Boxes className="h-5 w-5" />}
          />

          <SummaryKpiCard
            href="/inventory?lowStock=1"
            value={String(metrics.lowStockItems.length)}
            label="Low-Stock Alerts"
            sublabel={`${partiesSummary.suppliers} suppliers · ${partiesSummary.customers} customers`}
            accentClass={
              metrics.lowStockItems.length > 0
                ? "border-l-red-600"
                : "border-l-emerald-600"
            }
            iconBgClass={
              metrics.lowStockItems.length > 0
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-700"
            }
            icon={<AlertTriangle className="h-5 w-5" />}
          />
        </section>

        {/* Two-Column Overview: Low-Stock Alerts & Latest Sales */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Low-Stock Alerts */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Low-Stock Alerts ({metrics.lowStockItems.length})
                </h3>
              </div>
              <Link
                href="/inventory?lowStock=1"
                className="text-xs font-semibold text-amber-800 hover:underline"
              >
                Inspect in Inventory →
              </Link>
            </div>

            {metrics.lowStockItems.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
                <p className="mt-1.5 text-xs font-medium text-stone-700">
                  All active items are above reorder level
                </p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {metrics.lowStockItems.slice(0, 6).map((item) => {
                  const qty = item.owned_balance_qty ?? 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-amber-800">
                            {item.sku}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${qty <= 0
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-900"
                              }`}
                          >
                            {qty <= 0 ? "Out" : "Low"}
                          </span>
                        </div>
                        <p className="truncate text-xs font-medium text-stone-800">
                          {item.name}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold tabular-nums text-red-700">
                          {formatBaseQty(qty, item.base_unit)}
                        </p>
                        <p className="text-[11px] tabular-nums text-stone-400">
                          Min{" "}
                          {formatBaseQty(item.reorder_level_qty, item.base_unit)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Latest Sales Overview (from SALE_OUT ledger until Module 4 invoices) */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee className="h-4 w-4 text-rose-700" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Latest Sales Overview
                </h3>
              </div>
              <Link
                href="/inventory?tab=ledger"
                className="text-xs font-semibold text-amber-800 hover:underline"
              >
                View ledger →
              </Link>
            </div>

            {recentSales.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <ReceiptIndianRupee className="mx-auto h-7 w-7 text-stone-300" />
                <p className="mt-2 text-xs font-medium text-stone-700">
                  No sales recorded yet
                </p>
                <p className="mt-1 text-[11px] text-stone-400">
                  Use Sale Out in Inventory now; full POS & GST invoices unlock
                  in Module 4 (sales/).
                </p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {recentSales.map((sale) => (
                  <div
                    key={sale.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-amber-800">
                          {sale.sku}
                        </span>
                        {sale.lot_code && (
                          <span className="font-mono text-[10px] text-stone-400">
                            {sale.lot_code}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs font-medium text-stone-800">
                        {sale.note ?? sale.item_name}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-semibold tabular-nums text-rose-700">
                        -{formatBaseQty(Math.abs(sale.qty_delta), sale.base_unit)}
                      </p>
                      <p className="text-[11px] text-stone-400">
                        {new Date(sale.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Stock Activity */}
        <section className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-stone-600" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                Recent Stock Activity
              </h3>
            </div>
            <Link
              href="/inventory?tab=ledger"
              className="text-xs font-semibold text-amber-800 hover:underline"
            >
              Full ledger →
            </Link>
          </div>

          {recentLedger.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-stone-500">
              No stock movements recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {recentLedger.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-amber-800 shrink-0">
                      {entry.sku}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${TXN_BADGE_MAP[entry.txn_type]}`}
                    >
                      {entry.txn_type}
                    </span>
                    <span className="truncate text-xs text-stone-600">
                      {entry.note ?? entry.item_name}
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`text-xs font-semibold tabular-nums ${entry.qty_delta > 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                        }`}
                    >
                      {entry.qty_delta > 0 ? "+" : "-"}
                      {formatBaseQty(Math.abs(entry.qty_delta), entry.base_unit)}
                    </span>
                    <span className="ml-3 text-[11px] text-stone-400">
                      {entry.lot_code ?? "Unlotted"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </ErpSidebarLayout>
  );
}
