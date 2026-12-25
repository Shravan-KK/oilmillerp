"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Droplets,
  History,
  Layers,
  LayoutGrid,
  List,
  Package,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Sprout,
  Wheat,
  X,
} from "lucide-react";
import {
  ITEM_TYPE_META,
  formatBaseQty,
  formatPackVolume,
  formatPaiseToINR,
} from "@/core/utils/format";
import { ErpSidebarLayout } from "@/modules/kernel/components/ErpSidebarLayout";
import { ItemFormDrawer } from "@/modules/kernel/components/ItemFormDrawer";
import type {
  ItemRow,
  ItemType,
  ItemsSummary,
  PartyRow,
  PublicUser,
} from "@/modules/kernel/types";
import type {
  InventorySummary,
  LotBalanceRow,
  OwnershipType,
  StockBalanceRow,
  StockLedgerRow,
  StockTxnType,
} from "../types";
import { StockInDrawer } from "./StockInDrawer";
import { StockOutDrawer } from "./StockOutDrawer";

type InventoryTab = "BALANCES" | "LOTS" | "LEDGER" | "ITEMS";

interface InventoryLedgerViewProps {
  user: PublicUser;
  initialItems: ItemRow[];
  parties: PartyRow[];
  initialBalances: StockBalanceRow[];
  initialLots: LotBalanceRow[];
  initialLedger: StockLedgerRow[];
  initialSummary: InventorySummary;
  initialTab?: InventoryTab;
  initialLowStockOnly?: boolean;
}

const ITEM_TYPE_FILTERS: Array<{ value: ItemType | "ALL"; label: string }> = [
  { value: "ALL", label: "All Types" },
  { value: "FINISHED_SKU", label: "Finished SKU" },
  { value: "BULK_OIL", label: "Bulk Oil" },
  { value: "RAW_SEED", label: "Raw Seed" },
  { value: "ADDITIVE", label: "Additive" },
  { value: "OIL_CAKE", label: "Oil Cake" },
  { value: "SLUDGE", label: "Sludge" },
  { value: "PACKAGING", label: "Packaging" },
];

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

export function InventoryLedgerView({
  user,
  initialItems,
  parties,
  initialBalances,
  initialLots,
  initialLedger,
  initialSummary,
  initialTab = "BALANCES",
  initialLowStockOnly = false,
}: InventoryLedgerViewProps) {
  const router = useRouter();
  const [items, setItems] = useState<ItemRow[]>(initialItems);
  const [balances, setBalances] = useState<StockBalanceRow[]>(initialBalances);
  const [lots, setLots] = useState<LotBalanceRow[]>(initialLots);
  const [ledger, setLedger] = useState<StockLedgerRow[]>(initialLedger);
  const [summary, setSummary] = useState<InventorySummary>(initialSummary);

  const [activeTab, setActiveTab] = useState<InventoryTab>(initialTab);
  const [balanceView, setBalanceView] = useState<"CARDS" | "TABLE">("CARDS");
  const [search, setSearch] = useState("");
  const [ownershipFilter, setOwnershipFilter] = useState<"ALL" | OwnershipType>(
    "ALL"
  );
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStockOnly);
  const [itemTypeFilter, setItemTypeFilter] = useState<ItemType | "ALL">("ALL");
  const [itemStatusFilter, setItemStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [stockInMode, setStockInMode] = useState<
    "PURCHASE" | "OPENING_STOCK" | null
  >(null);
  const [stockOutMode, setStockOutMode] = useState<
    "SALE" | "ADJUSTMENT" | null
  >(null);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemRow | null>(null);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);

  const activeItems = useMemo(
    () => items.filter((it) => it.is_active),
    [items]
  );

  const filteredVisualGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const visible = activeItems.filter((item) => {
      const qty = item.owned_balance_qty ?? 0;
      if (
        lowStockOnly &&
        !(item.reorder_level_qty > 0 && qty <= item.reorder_level_qty)
      ) {
        return false;
      }
      if (q) {
        const hit =
          item.sku.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    return {
      packaging: visible
        .filter((i) => i.type === "PACKAGING")
        .sort(
          (a, b) =>
            (a.pack_volume_ml ?? Number.MAX_SAFE_INTEGER) -
            (b.pack_volume_ml ?? Number.MAX_SAFE_INTEGER)
        ),
      oilsAndCakes: visible.filter(
        (i) => i.type === "BULK_OIL" || i.type === "OIL_CAKE"
      ),
      seedsAndAdditives: visible.filter(
        (i) =>
          i.type === "RAW_SEED" ||
          i.type === "ADDITIVE" ||
          i.type === "SLUDGE"
      ),
      finishedSkus: visible
        .filter((i) => i.type === "FINISHED_SKU")
        .sort((a, b) => a.sku.localeCompare(b.sku)),
      totalMatched: visible.length,
    };
  }, [activeItems, search, lowStockOnly]);

  const filteredBalances = useMemo(() => {
    const q = search.trim().toLowerCase();
    return balances.filter((row) => {
      if (ownershipFilter !== "ALL" && row.ownership !== ownershipFilter) {
        return false;
      }
      if (
        lowStockOnly &&
        !(row.reorder_level_qty > 0 && row.balance_qty <= row.reorder_level_qty)
      ) {
        return false;
      }
      if (q) {
        const hit =
          row.sku.toLowerCase().includes(q) ||
          row.name.toLowerCase().includes(q) ||
          (row.owner_party_name ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [balances, search, ownershipFilter, lowStockOnly]);

  const filteredLots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lots.filter((row) => {
      if (ownershipFilter !== "ALL" && row.ownership !== ownershipFilter) {
        return false;
      }
      if (q) {
        const hit =
          row.lot_code.toLowerCase().includes(q) ||
          row.sku.toLowerCase().includes(q) ||
          row.item_name.toLowerCase().includes(q) ||
          (row.owner_party_name ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [lots, search, ownershipFilter]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledger.filter((row) => {
      if (ownershipFilter !== "ALL" && row.ownership !== ownershipFilter) {
        return false;
      }
      if (q) {
        const hit =
          row.sku.toLowerCase().includes(q) ||
          row.item_name.toLowerCase().includes(q) ||
          (row.lot_code ?? "").toLowerCase().includes(q) ||
          (row.note ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [ledger, search, ownershipFilter]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (itemTypeFilter !== "ALL" && item.type !== itemTypeFilter) {
        return false;
      }
      if (itemStatusFilter === "ACTIVE" && !item.is_active) return false;
      if (itemStatusFilter === "INACTIVE" && item.is_active) return false;
      if (q) {
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          (item.hsn_code ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, search, itemTypeFilter, itemStatusFilter]);

  async function refreshAll() {
    setRefreshing(true);
    setError(null);
    try {
      const [invRes, itemsRes] = await Promise.all([
        fetch("/api/inventory", { cache: "no-store" }),
        fetch("/api/items", { cache: "no-store" }),
      ]);

      if (invRes.status === 401 || itemsRes.status === 401) {
        router.push("/login");
        return;
      }

      const invData = (await invRes.json()) as {
        balances?: StockBalanceRow[];
        lots?: LotBalanceRow[];
        ledger?: StockLedgerRow[];
        summary?: InventorySummary;
        error?: string;
      };
      const itemsData = (await itemsRes.json()) as {
        items?: ItemRow[];
        error?: string;
      };

      if (
        !invRes.ok ||
        !invData.balances ||
        !invData.lots ||
        !invData.ledger ||
        !invData.summary
      ) {
        setError(invData.error ?? "Failed to refresh inventory.");
        return;
      }

      setBalances(invData.balances);
      setLots(invData.lots);
      setLedger(invData.ledger);
      setSummary(invData.summary);
      if (itemsRes.ok && itemsData.items) {
        setItems(itemsData.items);
      }
    } catch {
      setError("Network error while refreshing inventory.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleMovementSuccess(payload: {
    message: string;
    balances: StockBalanceRow[];
    lots: LotBalanceRow[];
    ledger: StockLedgerRow[];
    summary: InventorySummary;
  }) {
    setBalances(payload.balances);
    setLots(payload.lots);
    setLedger(payload.ledger);
    setSummary(payload.summary);
    setError(null);
    setNotice(payload.message);

    // Sync Item Master's Stock On Hand column
    const itemsRes = await fetch("/api/items", { cache: "no-store" }).catch(
      () => null
    );
    if (itemsRes && itemsRes.ok) {
      const itemsData = (await itemsRes.json().catch(() => ({}))) as {
        items?: ItemRow[];
      };
      if (itemsData.items) setItems(itemsData.items);
    }
  }

  function handleItemSaved(payload: {
    item: ItemRow;
    items: ItemRow[];
    summary: ItemsSummary;
    mode: "create" | "edit";
  }) {
    setItems(payload.items);
    setError(null);
    setNotice(
      payload.mode === "create"
        ? `Added item ${payload.item.sku} (${payload.item.name}).`
        : `Updated item ${payload.item.sku} (${payload.item.name}).`
    );
  }

  async function handleToggleItemActive(item: ItemRow) {
    setTogglingItemId(item.id);
    setError(null);
    try {
      const response = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !item.is_active }),
      });

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        item?: ItemRow;
        items?: ItemRow[];
        error?: string;
      };

      if (!response.ok || !data.item || !data.items) {
        setError(data.error ?? "Could not update item status.");
        return;
      }

      setItems(data.items);
      setNotice(
        `${data.item.sku} marked ${data.item.is_active ? "active" : "inactive"}.`
      );
    } catch {
      setError("Network error while updating item status.");
    } finally {
      setTogglingItemId(null);
    }
  }

  return (
    <ErpSidebarLayout user={user}>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
              Inventory & Item Master
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Manage your item catalog, traceable lots, and live stock balances
              across procured, sold, and opening stock movements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshAll}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 shadow-2xs hover:border-amber-500 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setItemDrawerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-900 shadow-2xs hover:border-amber-500 hover:bg-amber-50/40"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Item</span>
            </button>

            <button
              type="button"
              onClick={() => setStockInMode("PURCHASE")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-emerald-50 shadow-xs hover:bg-emerald-900"
            >
              <ArrowDownLeft className="h-3.5 w-3.5" />
              <span>Procure / Stock In</span>
            </button>

            <button
              type="button"
              onClick={() => setStockOutMode("SALE")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c241b] px-3.5 py-2 text-xs font-semibold text-amber-50 shadow-xs hover:bg-[#2a3628]"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              <span>Sale Out / Adjust</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <section className="mb-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">Stocked Items</span>
              <Boxes className="h-4 w-4 text-amber-700" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.trackedItems}
              <span className="ml-1.5 text-xs font-normal text-stone-500">
                / {activeItems.length} active SKUs
              </span>
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">Low-Stock Alerts</span>
              <AlertTriangle
                className={`h-4 w-4 ${
                  summary.lowStockCount > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.lowStockCount}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">Active Lots (FIFO)</span>
              <Layers className="h-4 w-4 text-sky-700" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.activeLots}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">Bulk Oil On Hand</span>
              <Droplets className="h-4 w-4 text-yellow-700" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.totalBulkLitres.toLocaleString("en-IN")}
              <span className="ml-1 text-xs font-normal text-stone-500">L</span>
            </p>
          </div>
        </section>

        {/* Tabs & Search Toolbar */}
        <section className="mb-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "BALANCES", label: "Stock Balances", icon: Boxes },
                  { id: "LOTS", label: "Traceable Lots (FIFO)", icon: Layers },
                  { id: "LEDGER", label: "Ledger History", icon: History },
                  { id: "ITEMS", label: "Item Master", icon: Package },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-[#1c241b] text-amber-50"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === "BALANCES" && (
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lowStockOnly}
                    onChange={(e) => setLowStockOnly(e.target.checked)}
                    className="h-4 w-4 rounded accent-amber-700"
                  />
                  <span>Low stock only</span>
                </label>

                <div className="flex rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setBalanceView("CARDS")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      balanceView === "CARDS"
                        ? "bg-white text-stone-900 shadow-2xs"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBalanceView("TABLE")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                      balanceView === "TABLE"
                        ? "bg-white text-stone-900 shadow-2xs"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    <span>Table</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeTab === "ITEMS"
                    ? "Search items by SKU or name..."
                    : "Search by SKU, item name, lot code, or note..."
                }
                className="w-full rounded-xl border border-stone-300 bg-stone-50/50 py-2 pl-10 pr-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeTab === "ITEMS" ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-stone-500">
                  Status:
                </span>
                {(["ALL", "ACTIVE", "INACTIVE"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setItemStatusFilter(status)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      itemStatusFilter === status
                        ? "bg-[#1c241b] text-amber-50"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                    }`}
                  >
                    {status === "ALL"
                      ? "All"
                      : status === "ACTIVE"
                      ? "Active"
                      : "Inactive"}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-stone-500">
                  Ownership:
                </span>
                {(["ALL", "OWNED", "JOB_WORK"] as const).map((own) => (
                  <button
                    key={own}
                    type="button"
                    onClick={() => setOwnershipFilter(own)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      ownershipFilter === own
                        ? "bg-[#1c241b] text-amber-50"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                    }`}
                  >
                    {own === "ALL"
                      ? "All"
                      : own === "OWNED"
                      ? "Owned"
                      : "Job-Work"}
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeTab === "ITEMS" && (
            <div className="flex flex-wrap gap-1.5 border-t border-stone-100 pt-3">
              {ITEM_TYPE_FILTERS.map((filter) => {
                const active = itemTypeFilter === filter.value;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setItemTypeFilter(filter.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-amber-600 bg-amber-100 text-amber-950"
                        : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:bg-stone-100"
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {notice && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Tab 1: Stock Balances (Cards View + Detailed Table View) */}
        {activeTab === "BALANCES" && balanceView === "CARDS" && (
          <div className="space-y-6">
            {filteredVisualGroups.totalMatched === 0 ? (
              <section className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center text-sm text-stone-500 shadow-2xs">
                No matching items found.
              </section>
            ) : (
              <>
                {filteredVisualGroups.packaging.length > 0 && (
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                      Empty Bottles & Packaging (pcs)
                    </h3>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                      {filteredVisualGroups.packaging.map((bottle) => {
                        const qty = bottle.owned_balance_qty ?? 0;
                        const isOut =
                          bottle.reorder_level_qty > 0 && qty <= 0;
                        const isLow =
                          bottle.reorder_level_qty > 0 &&
                          qty > 0 &&
                          qty <= bottle.reorder_level_qty;
                        const volLabel = bottle.pack_volume_ml
                          ? `${formatPackVolume(bottle.pack_volume_ml)} Bottle`
                          : bottle.name;
                        return (
                          <div
                            key={bottle.id}
                            className={`flex items-center gap-3.5 rounded-xl border border-l-4 bg-white px-4 py-3.5 shadow-2xs ${
                              isOut
                                ? "border-red-300 border-l-red-600"
                                : isLow
                                ? "border-amber-300 border-l-amber-500"
                                : "border-stone-200 border-l-sky-600"
                            }`}
                          >
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                              <Package className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="text-2xl font-bold tabular-nums text-stone-900">
                                  {qty.toLocaleString("en-IN")}
                                </p>
                                {(isOut || isLow) && (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                      isOut
                                        ? "bg-red-100 text-red-800"
                                        : "bg-amber-100 text-amber-900"
                                    }`}
                                  >
                                    {isOut ? "Out" : "Low"}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-xs font-medium text-stone-700">
                                {volLabel} (pcs)
                              </p>
                              <p className="text-[11px] text-stone-400 tabular-nums">
                                Min {bottle.reorder_level_qty} pcs · {bottle.sku}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {filteredVisualGroups.oilsAndCakes.length > 0 && (
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                      Bulk Oils (ltr) & Oil Cakes (kg)
                    </h3>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                      {filteredVisualGroups.oilsAndCakes.map((item) => {
                        const qty = item.owned_balance_qty ?? 0;
                        const isOil = item.type === "BULK_OIL";
                        const isOut =
                          item.reorder_level_qty > 0 && qty <= 0;
                        const isLow =
                          item.reorder_level_qty > 0 &&
                          qty > 0 &&
                          qty <= item.reorder_level_qty;
                        const displayVal = isOil
                          ? Number(item.approx_litres ?? 0).toLocaleString(
                              "en-IN",
                              { maximumFractionDigits: 1 }
                            )
                          : (qty / 1000).toLocaleString("en-IN", {
                              maximumFractionDigits: 2,
                            });
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center gap-3.5 rounded-xl border border-l-4 bg-white px-4 py-3.5 shadow-2xs ${
                              isOut
                                ? "border-red-300 border-l-red-600"
                                : isLow
                                ? "border-amber-300 border-l-amber-500"
                                : isOil
                                ? "border-stone-200 border-l-yellow-500"
                                : "border-stone-200 border-l-stone-500"
                            }`}
                          >
                            <div
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                                isOil
                                  ? "bg-yellow-50 text-yellow-700"
                                  : "bg-stone-100 text-stone-700"
                              }`}
                            >
                              {isOil ? (
                                <Droplets className="h-5 w-5" />
                              ) : (
                                <Wheat className="h-5 w-5" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="text-2xl font-bold tabular-nums text-stone-900">
                                  {displayVal}
                                </p>
                                {(isOut || isLow) && (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                      isOut
                                        ? "bg-red-100 text-red-800"
                                        : "bg-amber-100 text-amber-900"
                                    }`}
                                  >
                                    {isOut ? "Out" : "Low"}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-xs font-medium text-stone-700">
                                {item.name
                                  .replace("Cold-Pressed ", "")
                                  .replace(" (Bulk)", "")}{" "}
                                ({isOil ? "ltr" : "kg"})
                              </p>
                              <p className="font-mono text-[10px] text-stone-400">
                                {item.sku}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {filteredVisualGroups.seedsAndAdditives.length > 0 && (
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                      Raw Seeds & Additives (kg)
                    </h3>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                      {filteredVisualGroups.seedsAndAdditives.map((item) => {
                        const qty = item.owned_balance_qty ?? 0;
                        const isOut =
                          item.reorder_level_qty > 0 && qty <= 0;
                        const isLow =
                          item.reorder_level_qty > 0 &&
                          qty > 0 &&
                          qty <= item.reorder_level_qty;
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center gap-3.5 rounded-xl border border-l-4 bg-white px-4 py-3.5 shadow-2xs ${
                              isOut
                                ? "border-red-300 border-l-red-600"
                                : isLow
                                ? "border-amber-300 border-l-amber-500"
                                : "border-stone-200 border-l-amber-600"
                            }`}
                          >
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                              <Sprout className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="text-2xl font-bold tabular-nums text-stone-900">
                                  {(qty / 1000).toLocaleString("en-IN", {
                                    maximumFractionDigits: 2,
                                  })}
                                </p>
                                {(isOut || isLow) && (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                      isOut
                                        ? "bg-red-100 text-red-800"
                                        : "bg-amber-100 text-amber-900"
                                    }`}
                                  >
                                    {isOut ? "Out" : "Low"}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-xs font-medium text-stone-700">
                                {item.name} (kg)
                              </p>
                              <p className="font-mono text-[10px] text-stone-400">
                                {item.sku}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {filteredVisualGroups.finishedSkus.length > 0 && (
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                      Finished Retail SKUs (pcs)
                    </h3>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                      {filteredVisualGroups.finishedSkus.map((item) => {
                        const qty = item.owned_balance_qty ?? 0;
                        const isOut =
                          item.reorder_level_qty > 0 && qty <= 0;
                        const isLow =
                          item.reorder_level_qty > 0 &&
                          qty > 0 &&
                          qty <= item.reorder_level_qty;
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center gap-3.5 rounded-xl border border-l-4 bg-white px-4 py-3.5 shadow-2xs ${
                              isOut
                                ? "border-red-300 border-l-red-600"
                                : isLow
                                ? "border-amber-300 border-l-amber-500"
                                : "border-stone-200 border-l-emerald-600"
                            }`}
                          >
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                              <Boxes className="h-5 w-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="text-2xl font-bold tabular-nums text-stone-900">
                                  {qty.toLocaleString("en-IN")}
                                </p>
                                {(isOut || isLow) && (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                      isOut
                                        ? "bg-red-100 text-red-800"
                                        : "bg-amber-100 text-amber-900"
                                    }`}
                                  >
                                    {isOut ? "Out" : "Low"}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-xs font-medium text-stone-700">
                                {item.name.replace("Chekku ", "")} (pcs)
                              </p>
                              <p className="font-mono text-[10px] text-stone-400">
                                {item.sku}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "BALANCES" && balanceView === "TABLE" && (
          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
            {filteredBalances.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-stone-500">
                No matching stock balances found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <th className="px-5 py-3.5">SKU & Item</th>
                      <th className="px-4 py-3.5">Type</th>
                      <th className="px-4 py-3.5">Ownership</th>
                      <th className="px-4 py-3.5 text-right">Stock On Hand</th>
                      <th className="px-4 py-3.5 text-right">Approx. Litres</th>
                      <th className="px-4 py-3.5 text-right">Reorder Level</th>
                      <th className="px-5 py-3.5 text-right">Health</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredBalances.map((row) => {
                      const meta = ITEM_TYPE_META[row.type];
                      const isOut = row.balance_qty <= 0;
                      const isLow =
                        row.reorder_level_qty > 0 &&
                        row.balance_qty <= row.reorder_level_qty;
                      return (
                        <tr
                          key={`${row.item_id}-${row.ownership}-${row.owner_party_id ?? "owned"}`}
                          className="hover:bg-amber-50/35"
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-mono text-xs font-semibold text-amber-800">
                              {row.sku}
                            </div>
                            <div className="mt-0.5 font-medium text-stone-900">
                              {row.name}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                            >
                              {meta.shortLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                            {row.ownership === "OWNED" ? (
                              <span className="font-medium text-stone-700">
                                Owned
                              </span>
                            ) : (
                              <div>
                                <span className="font-semibold text-sky-800">
                                  Job-Work
                                </span>
                                {row.owner_party_name && (
                                  <div className="text-[11px] text-stone-500">
                                    {row.owner_party_name}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap font-semibold text-stone-900">
                            {formatBaseQty(row.balance_qty, row.base_unit)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap text-stone-600">
                            {row.approx_litres ? `${row.approx_litres} L` : "—"}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap text-stone-600">
                            {row.reorder_level_qty === 0
                              ? "—"
                              : formatBaseQty(
                                  row.reorder_level_qty,
                                  row.base_unit
                                )}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {isOut ? (
                              <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">
                                Out of Stock
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                                Low Stock
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                                Healthy
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Traceable Lots */}
        {activeTab === "LOTS" && (
          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
            {filteredLots.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-stone-500">
                No matching lots found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <th className="px-5 py-3.5">Lot Code</th>
                      <th className="px-4 py-3.5">Item</th>
                      <th className="px-4 py-3.5">Source</th>
                      <th className="px-4 py-3.5 text-right">Unit Cost</th>
                      <th className="px-4 py-3.5 text-right">Moisture</th>
                      <th className="px-5 py-3.5 text-right">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredLots.map((lot) => (
                      <tr key={lot.lot_id} className="hover:bg-amber-50/35">
                        <td className="px-5 py-3.5 font-mono text-xs font-semibold text-amber-900 whitespace-nowrap">
                          {lot.lot_code}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-mono text-[11px] text-stone-500">
                            {lot.sku}
                          </div>
                          <div className="font-medium text-stone-900">
                            {lot.item_name}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-stone-600 whitespace-nowrap">
                          <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-[11px]">
                            {lot.source_type}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap text-stone-800">
                          {formatPaiseToINR(lot.unit_cost_paise)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap text-stone-600">
                          {lot.moisture_pct ? `${lot.moisture_pct}%` : "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums whitespace-nowrap font-semibold text-stone-900">
                          {formatBaseQty(lot.balance_qty, lot.base_unit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 3: Ledger History */}
        {activeTab === "LEDGER" && (
          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
            {filteredLedger.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-stone-500">
                No ledger entries found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <th className="px-5 py-3.5">Date & Time</th>
                      <th className="px-4 py-3.5">Item</th>
                      <th className="px-4 py-3.5">Lot</th>
                      <th className="px-4 py-3.5">Type</th>
                      <th className="px-4 py-3.5 text-right">Qty Delta</th>
                      <th className="px-5 py-3.5">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredLedger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-amber-50/35">
                        <td className="px-5 py-3.5 text-xs text-stone-500 whitespace-nowrap tabular-nums">
                          {new Date(entry.created_at).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-mono text-xs font-semibold text-amber-800 mr-1.5">
                            {entry.sku}
                          </span>
                          <span className="text-stone-900">{entry.item_name}</span>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-stone-700 whitespace-nowrap">
                          {entry.lot_code ?? "—"}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${TXN_BADGE_MAP[entry.txn_type]}`}
                          >
                            {entry.txn_type}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right tabular-nums whitespace-nowrap font-semibold ${
                            entry.qty_delta > 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {entry.qty_delta > 0 ? "+" : "-"}
                          {formatBaseQty(
                            Math.abs(entry.qty_delta),
                            entry.base_unit
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-stone-600 max-w-xs truncate">
                          {entry.note ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 4: Item Master (Catalog & CRUD) */}
        {activeTab === "ITEMS" && (
          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
            {filteredItems.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-stone-500">
                No matching items found in catalog.
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        <th className="px-5 py-3.5">SKU & Item Name</th>
                        <th className="px-4 py-3.5">Type</th>
                        <th className="px-4 py-3.5">Unit & Specs</th>
                        <th className="px-4 py-3.5 text-right">Default Price</th>
                        <th className="px-4 py-3.5 text-right">Stock On Hand</th>
                        <th className="px-4 py-3.5 text-right">Reorder Level</th>
                        <th className="px-4 py-3.5 text-right">Status</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {filteredItems.map((item) => {
                        const meta = ITEM_TYPE_META[item.type];
                        const priceUnit = item.base_unit === "GRAM" ? "kg" : "pc";
                        return (
                          <tr key={item.id} className="hover:bg-amber-50/35">
                            <td className="px-5 py-3.5">
                              <div className="font-mono text-xs font-semibold text-amber-800">
                                {item.sku}
                              </div>
                              <div className="mt-0.5 font-medium text-stone-900">
                                {item.name}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                              >
                                {meta.shortLabel}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-700">
                                <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-stone-800">
                                  {item.base_unit}
                                </span>
                                {item.pack_volume_ml !== null && (
                                  <span className="text-stone-600">
                                    · {formatPackVolume(item.pack_volume_ml)}
                                  </span>
                                )}
                                {item.shelf_life_months !== null && (
                                  <span className="text-stone-500">
                                    · {item.shelf_life_months} mo
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                              <span className="font-semibold text-stone-900">
                                {formatPaiseToINR(item.default_price_paise)}
                              </span>
                              <span className="ml-1 text-xs text-stone-500">
                                / {priceUnit}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                              <div className="font-semibold text-stone-900">
                                {formatBaseQty(
                                  item.owned_balance_qty ?? 0,
                                  item.base_unit
                                )}
                              </div>
                              {item.approx_litres && (
                                <div className="text-[11px] text-stone-500">
                                  ≈ {item.approx_litres} L
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap text-stone-700">
                              {item.reorder_level_qty === 0
                                ? "—"
                                : formatBaseQty(
                                    item.reorder_level_qty,
                                    item.base_unit
                                  )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              {item.is_active ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 ring-1 ring-inset ring-stone-200">
                                  <span className="h-1.5 w-1.5 rounded-full bg-stone-400" />
                                  Inactive
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItem(item);
                                    setItemDrawerOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:border-amber-400 hover:bg-amber-50/50"
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleItemActive(item)}
                                  disabled={togglingItemId === item.id}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                                    item.is_active
                                      ? "border-stone-200 bg-white text-stone-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                      : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                  }`}
                                >
                                  <Power className="h-3 w-3" />
                                  <span>
                                    {item.is_active ? "Deactivate" : "Activate"}
                                  </span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <div className="divide-y divide-stone-100 md:hidden">
                  {filteredItems.map((item) => {
                    const meta = ITEM_TYPE_META[item.type];
                    const priceUnit = item.base_unit === "GRAM" ? "kg" : "pc";
                    return (
                      <div key={item.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-xs font-semibold text-amber-800">
                              {item.sku}
                            </div>
                            <div className="font-medium text-stone-900">
                              {item.name}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.shortLabel}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs text-stone-600">
                          <div>
                            <span className="text-stone-400">Price: </span>
                            <span className="font-semibold text-stone-900 tabular-nums">
                              {formatPaiseToINR(item.default_price_paise)}/{priceUnit}
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-400">Stock: </span>
                            <span className="font-semibold text-stone-900 tabular-nums">
                              {formatBaseQty(
                                item.owned_balance_qty ?? 0,
                                item.base_unit
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setItemDrawerOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleItemActive(item)}
                            disabled={togglingItemId === item.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 disabled:opacity-50"
                          >
                            <Power className="h-3 w-3" />
                            <span>
                              {item.is_active ? "Deactivate" : "Activate"}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}
      </main>

      {stockInMode && (
        <StockInDrawer
          initialMode={stockInMode}
          items={activeItems}
          parties={parties}
          onClose={() => setStockInMode(null)}
          onSuccess={handleMovementSuccess}
        />
      )}

      {stockOutMode && (
        <StockOutDrawer
          initialMode={stockOutMode}
          items={activeItems}
          parties={parties}
          lots={lots}
          balances={balances}
          onClose={() => setStockOutMode(null)}
          onSuccess={handleMovementSuccess}
        />
      )}

      {itemDrawerOpen && (
        <ItemFormDrawer
          key={editingItem?.id ?? "new"}
          editingItem={editingItem}
          onClose={() => setItemDrawerOpen(false)}
          onSaved={handleItemSaved}
        />
      )}
    </ErpSidebarLayout>
  );
}
