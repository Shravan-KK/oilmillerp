"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { formatBaseQty } from "@/core/utils/format";
import type { ItemRow, PartyRow } from "@/modules/kernel/types";
import type {
  InventorySummary,
  LotBalanceRow,
  OwnershipType,
  StockBalanceRow,
  StockLedgerRow,
} from "../types";

interface StockOutDrawerProps {
  initialMode: "SALE" | "ADJUSTMENT";
  items: ItemRow[];
  parties: PartyRow[];
  lots: LotBalanceRow[];
  balances: StockBalanceRow[];
  onClose: () => void;
  onSuccess: (payload: {
    message: string;
    balances: StockBalanceRow[];
    lots: LotBalanceRow[];
    ledger: StockLedgerRow[];
    summary: InventorySummary;
  }) => void;
}

export function StockOutDrawer({
  initialMode,
  items,
  parties,
  lots,
  balances,
  onClose,
  onSuccess,
}: StockOutDrawerProps) {
  const [mode, setMode] = useState<"SALE" | "ADJUSTMENT">(initialMode);
  const [adjustDirection, setAdjustDirection] = useState<"ADD" | "DEDUCT">(
    "DEDUCT"
  );
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [ownership, setOwnership] = useState<OwnershipType>("OWNED");
  const [ownerPartyId, setOwnerPartyId] = useState("");
  const [lotId, setLotId] = useState("");
  const [qtyInput, setQtyInput] = useState("");
  const [weightUnit, setWeightUnit] = useState<"KG" | "G">("KG");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedItem = items.find((it) => it.id === itemId) ?? null;
  const jobWorkParties = parties.filter((p) => p.is_job_work_client);

  const matchingLots = useMemo(
    () =>
      lots.filter(
        (l) =>
          l.item_id === itemId &&
          l.ownership === ownership &&
          (ownership === "OWNED" || l.owner_party_id === ownerPartyId) &&
          l.balance_qty > 0
      ),
    [lots, itemId, ownership, ownerPartyId]
  );

  const currentBalance = useMemo(() => {
    const match = balances.find(
      (b) =>
        b.item_id === itemId &&
        b.ownership === ownership &&
        (ownership === "OWNED" || b.owner_party_id === ownerPartyId)
    );
    return match?.balance_qty ?? 0;
  }, [balances, itemId, ownership, ownerPartyId]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!selectedItem) {
      setError("Please select an item.");
      return;
    }

    if (ownership === "JOB_WORK" && !ownerPartyId) {
      setError("Select the job-work client party.");
      return;
    }

    const parsedQty = Number(qtyInput);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError("Quantity must be greater than 0.");
      return;
    }

    const baseQty =
      selectedItem.base_unit === "GRAM" && weightUnit === "KG"
        ? Math.round(parsedQty * 1000)
        : Math.round(parsedQty);

    if (baseQty <= 0) {
      setError("Quantity in base units must be greater than 0.");
      return;
    }

    if (mode === "ADJUSTMENT" && !note.trim()) {
      setError("Please enter a reason/note for the stock adjustment.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "SALE"
          ? "/api/inventory/sale-out"
          : "/api/inventory/adjustments";

      const payload =
        mode === "SALE"
          ? {
              item_id: selectedItem.id,
              ownership,
              owner_party_id: ownership === "JOB_WORK" ? ownerPartyId : null,
              lot_id: lotId || null,
              qty: baseQty,
              note: note.trim() || null,
            }
          : {
              item_id: selectedItem.id,
              ownership,
              owner_party_id: ownership === "JOB_WORK" ? ownerPartyId : null,
              lot_id: lotId || null,
              qty_delta: adjustDirection === "DEDUCT" ? -baseQty : baseQty,
              note: note.trim(),
            };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        deductions?: Array<{ lotCode: string; deductedQty: number }>;
        balances?: StockBalanceRow[];
        lots?: LotBalanceRow[];
        ledger?: StockLedgerRow[];
        summary?: InventorySummary;
        error?: string;
      };

      if (
        !response.ok ||
        !data.balances ||
        !data.lots ||
        !data.ledger ||
        !data.summary
      ) {
        setError(data.error ?? "Failed to post stock movement.");
        setSubmitting(false);
        return;
      }

      const lotSummary =
        data.deductions && data.deductions.length > 0
          ? ` via ${data.deductions.map((d) => d.lotCode).join(", ")}`
          : "";

      onSuccess({
        message:
          mode === "SALE"
            ? `Sold ${formatBaseQty(baseQty, selectedItem.base_unit)} of ${
                selectedItem.sku
              }${lotSummary}.`
            : `Adjusted ${selectedItem.sku} by ${
                adjustDirection === "DEDUCT" ? "-" : "+"
              }${formatBaseQty(baseQty, selectedItem.base_unit)}.`,
        balances: data.balances,
        lots: data.lots,
        ledger: data.ledger,
        summary: data.summary,
      });
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while posting stock movement.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-out-title"
    >
      <div
        className="fixed inset-0 bg-stone-950/40 backdrop-blur-[1px]"
        onClick={() => !submitting && onClose()}
      />

      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-stone-200 bg-[#faf8f3] shadow-2xl">
        <div className="flex items-start justify-between border-b border-stone-200 bg-white px-6 py-4">
          <div>
            <h2
              id="stock-out-title"
              className="text-lg font-semibold text-stone-900"
            >
              Stock Out (Sold / Adjustment)
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Deducts sold items via FIFO (or chosen lot) and appends to the ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Mode Switch */}
            <div>
              <span className="block text-xs font-semibold text-stone-700 mb-1.5">
                Operation
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-300 bg-white p-1">
                {(
                  [
                    { value: "SALE", label: "Sold (FIFO Out)" },
                    { value: "ADJUSTMENT", label: "Stock Adjustment" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMode(opt.value)}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${
                      mode === opt.value
                        ? "bg-[#1c241b] text-amber-50"
                        : "text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {mode === "ADJUSTMENT" && (
              <div>
                <span className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Adjustment Direction
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-300 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setAdjustDirection("DEDUCT")}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      adjustDirection === "DEDUCT"
                        ? "bg-red-700 text-white"
                        : "text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    Deduct (- Stock)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustDirection("ADD")}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      adjustDirection === "ADD"
                        ? "bg-emerald-700 text-white"
                        : "text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    Add (+ Stock)
                  </button>
                </div>
              </div>
            )}

            {/* Item Select */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="so-item"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Item *
                </label>
                {selectedItem && (
                  <span className="text-[11px] font-medium text-amber-900">
                    Available: {formatBaseQty(currentBalance, selectedItem.base_unit)}
                  </span>
                )}
              </div>
              <select
                id="so-item"
                value={itemId}
                onChange={(e) => {
                  setItemId(e.target.value);
                  setLotId("");
                }}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              >
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.sku} — {it.name} ({it.base_unit})
                  </option>
                ))}
              </select>
            </div>

            {/* Ownership */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Ownership
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-300 bg-white p-1">
                  {(["OWNED", "JOB_WORK"] as const).map((own) => (
                    <button
                      key={own}
                      type="button"
                      onClick={() => {
                        setOwnership(own);
                        setLotId("");
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                        ownership === own
                          ? "bg-amber-600 text-white"
                          : "text-stone-600 hover:bg-stone-100"
                      }`}
                    >
                      {own === "OWNED" ? "Owned" : "Job-Work"}
                    </button>
                  ))}
                </div>
              </div>

              {ownership === "JOB_WORK" && (
                <div>
                  <label
                    htmlFor="so-party"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    Job-Work Client *
                  </label>
                  <select
                    id="so-party"
                    value={ownerPartyId}
                    onChange={(e) => {
                      setOwnerPartyId(e.target.value);
                      setLotId("");
                    }}
                    required
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none"
                  >
                    <option value="">Select client...</option>
                    {jobWorkParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Lot Selection */}
            <div>
              <label
                htmlFor="so-lot"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Lot Selection
              </label>
              <select
                id="so-lot"
                value={lotId}
                onChange={(e) => setLotId(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none"
              >
                <option value="">
                  {mode === "SALE"
                    ? "Auto-deduct oldest lots first (FIFO)"
                    : "General item balance (no specific lot)"}
                </option>
                {matchingLots.map((l) => (
                  <option key={l.lot_id} value={l.lot_id}>
                    {l.lot_code} — {formatBaseQty(l.balance_qty, l.base_unit)} avail
                  </option>
                ))}
              </select>
            </div>

            {/* Quantity */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="so-qty"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Quantity (
                  {selectedItem?.base_unit === "GRAM"
                    ? weightUnit.toLowerCase()
                    : "pcs"}
                  ) *
                </label>
                {selectedItem?.base_unit === "GRAM" && (
                  <div className="flex rounded-md border border-stone-300 bg-white p-0.5 text-[10px] font-semibold">
                    {(["KG", "G"] as const).map((wu) => (
                      <button
                        key={wu}
                        type="button"
                        onClick={() => setWeightUnit(wu)}
                        className={`rounded px-1.5 py-0.5 ${
                          weightUnit === wu
                            ? "bg-amber-100 text-amber-950"
                            : "text-stone-500"
                        }`}
                      >
                        {wu.toLowerCase()}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input
                id="so-qty"
                type="number"
                min="0.001"
                step={
                  selectedItem?.base_unit === "GRAM" && weightUnit === "KG"
                    ? "0.01"
                    : "1"
                }
                required
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                placeholder="10"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>

            {/* Note */}
            <div>
              <label
                htmlFor="so-note"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                {mode === "ADJUSTMENT"
                  ? "Reason / Note *"
                  : "Note / Bill Reference"}
              </label>
              <input
                id="so-note"
                type="text"
                required={mode === "ADJUSTMENT"}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  mode === "SALE"
                    ? "e.g., Counter sale / Wholesale dispatch"
                    : "e.g., Physical count variance / Bottle breakage"
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-stone-200 bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1c241b] px-5 py-2.5 text-xs font-semibold text-amber-50 hover:bg-[#2a3628] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {submitting
                  ? "Posting..."
                  : mode === "SALE"
                  ? "Post Sale Out"
                  : "Post Adjustment"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
