"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import type { ItemRow, PartyRow } from "@/modules/kernel/types";
import type {
  InventorySummary,
  LotBalanceRow,
  OwnershipType,
  StockBalanceRow,
  StockLedgerRow,
} from "../types";

interface StockInDrawerProps {
  initialMode: "PURCHASE" | "OPENING_STOCK";
  items: ItemRow[];
  parties: PartyRow[];
  onClose: () => void;
  onSuccess: (payload: {
    message: string;
    balances: StockBalanceRow[];
    lots: LotBalanceRow[];
    ledger: StockLedgerRow[];
    summary: InventorySummary;
  }) => void;
}

export function StockInDrawer({
  initialMode,
  items,
  parties,
  onClose,
  onSuccess,
}: StockInDrawerProps) {
  const [mode, setMode] = useState<"PURCHASE" | "OPENING_STOCK">(initialMode);
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [ownership, setOwnership] = useState<OwnershipType>("OWNED");
  const [ownerPartyId, setOwnerPartyId] = useState("");
  const [qtyInput, setQtyInput] = useState("");
  const [weightUnit, setWeightUnit] = useState<"KG" | "G">("KG");
  const [unitCostRupees, setUnitCostRupees] = useState("");
  const [moisturePct, setMoisturePct] = useState("");
  const [bestBeforeDate, setBestBeforeDate] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedItem = items.find((it) => it.id === itemId) ?? null;
  const jobWorkParties = parties.filter((p) => p.is_job_work_client);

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

    const effectiveCost =
      unitCostRupees.trim() !== ""
        ? Number(unitCostRupees)
        : selectedItem.default_price_paise / 100;
    if (!Number.isFinite(effectiveCost) || effectiveCost < 0) {
      setError("Unit cost must be 0 or greater.");
      return;
    }

    const effectiveOwnership = mode === "PURCHASE" ? "OWNED" : ownership;
    if (effectiveOwnership === "JOB_WORK" && !ownerPartyId) {
      setError("Select the job-work client party.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/inventory/stock-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          item_id: selectedItem.id,
          ownership: effectiveOwnership,
          owner_party_id: effectiveOwnership === "JOB_WORK" ? ownerPartyId : null,
          qty: baseQty,
          unit_cost_paise: Math.round(effectiveCost * 100),
          moisture_pct: moisturePct.trim() !== "" ? Number(moisturePct) : null,
          best_before_at: bestBeforeDate || null,
          note: note.trim() || null,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        created?: { lotCode: string };
        balances?: StockBalanceRow[];
        lots?: LotBalanceRow[];
        ledger?: StockLedgerRow[];
        summary?: InventorySummary;
        error?: string;
      };

      if (
        !response.ok ||
        !data.created ||
        !data.balances ||
        !data.lots ||
        !data.ledger ||
        !data.summary
      ) {
        setError(data.error ?? "Failed to record stock-in.");
        setSubmitting(false);
        return;
      }

      onSuccess({
        message: `${
          mode === "PURCHASE" ? "Procured" : "Opening stock added"
        } (${data.created.lotCode}) for ${selectedItem.sku}.`,
        balances: data.balances,
        lots: data.lots,
        ledger: data.ledger,
        summary: data.summary,
      });
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while recording stock-in.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-in-title"
    >
      <div
        className="fixed inset-0 bg-stone-950/40 backdrop-blur-[1px]"
        onClick={() => !submitting && onClose()}
      />

      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-stone-200 bg-[#faf8f3] shadow-2xl">
        <div className="flex items-start justify-between border-b border-stone-200 bg-white px-6 py-4">
          <div>
            <h2
              id="stock-in-title"
              className="text-lg font-semibold text-stone-900"
            >
              Stock In (Procured / Opening)
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Creates a traceable lot and dynamically updates inventory balances.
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
                Transaction Type
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-300 bg-white p-1">
                {(
                  [
                    { value: "PURCHASE", label: "Procured (Purchase In)" },
                    { value: "OPENING_STOCK", label: "Opening Balance" },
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

            {/* Item Select */}
            <div>
              <label
                htmlFor="si-item"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Item *
              </label>
              <select
                id="si-item"
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              >
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.sku} — {it.name} ({it.base_unit})
                  </option>
                ))}
              </select>
            </div>

            {/* Ownership (for Opening Stock) */}
            {mode === "OPENING_STOCK" && (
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
                        onClick={() => setOwnership(own)}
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
                      htmlFor="si-party"
                      className="block text-xs font-semibold text-stone-700 mb-1.5"
                    >
                      Job-Work Client *
                    </label>
                    <select
                      id="si-party"
                      value={ownerPartyId}
                      onChange={(e) => setOwnerPartyId(e.target.value)}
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
            )}

            {/* Quantity & Unit Cost */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="si-qty"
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
                  id="si-qty"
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
                  placeholder={selectedItem?.base_unit === "GRAM" ? "100" : "50"}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="si-cost"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Unit Cost (₹ /{" "}
                  {selectedItem?.base_unit === "GRAM" ? "kg" : "pc"})
                </label>
                <input
                  id="si-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={unitCostRupees}
                  onChange={(e) => setUnitCostRupees(e.target.value)}
                  placeholder={
                    selectedItem
                      ? (selectedItem.default_price_paise / 100).toFixed(2)
                      : "0.00"
                  }
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>
            </div>

            {/* Optional Moisture & Best Before */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="si-moisture"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Moisture % (Optional)
                </label>
                <input
                  id="si-moisture"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={moisturePct}
                  onChange={(e) => setMoisturePct(e.target.value)}
                  placeholder="6.5"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="si-bb"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Best Before (Optional)
                </label>
                <input
                  id="si-bb"
                  type="date"
                  value={bestBeforeDate}
                  onChange={(e) => setBestBeforeDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>
            </div>

            {/* Note */}
            <div>
              <label
                htmlFor="si-note"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Note / Supplier Reference
              </label>
              <input
                id="si-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  mode === "PURCHASE"
                    ? "e.g., Procured from Pollachi Mandi — 5 bags"
                    : "e.g., Initial godown count"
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
                  ? "Recording..."
                  : mode === "PURCHASE"
                  ? "Post Purchase Stock In"
                  : "Post Opening Stock"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
