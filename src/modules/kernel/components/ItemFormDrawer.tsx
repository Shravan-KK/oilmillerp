"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Sparkles, X } from "lucide-react";
import { ITEM_TYPE_META } from "@/core/utils/format";
import {
  DEFAULT_UNIT_BY_TYPE,
  ITEM_TYPES,
  SKU_PREFIX_BY_TYPE,
} from "@/modules/kernel/items.validation";
import type {
  BaseUnit,
  ItemRow,
  ItemType,
  ItemsSummary,
} from "@/modules/kernel/types";

interface ItemFormDrawerProps {
  editingItem: ItemRow | null;
  onClose: () => void;
  onSaved: (payload: {
    item: ItemRow;
    items: ItemRow[];
    summary: ItemsSummary;
    mode: "create" | "edit";
  }) => void;
}

function showPackVolumeForType(type: ItemType): boolean {
  return type === "PACKAGING" || type === "FINISHED_SKU";
}

function showShelfLifeForType(type: ItemType): boolean {
  return (
    type === "ADDITIVE" ||
    type === "BULK_OIL" ||
    type === "OIL_CAKE" ||
    type === "FINISHED_SKU"
  );
}

function getInitialReorderState(editingItem: ItemRow | null): {
  input: string;
  weightUnit: "KG" | "G";
} {
  if (!editingItem) {
    return { input: "0", weightUnit: "KG" };
  }
  if (editingItem.base_unit === "GRAM") {
    if (
      editingItem.reorder_level_qty === 0 ||
      editingItem.reorder_level_qty >= 1000
    ) {
      return {
        input: String(editingItem.reorder_level_qty / 1000),
        weightUnit: "KG",
      };
    }
    return { input: String(editingItem.reorder_level_qty), weightUnit: "G" };
  }
  return { input: String(editingItem.reorder_level_qty), weightUnit: "KG" };
}

export function ItemFormDrawer({
  editingItem,
  onClose,
  onSaved,
}: ItemFormDrawerProps) {
  const isEdit = editingItem !== null;
  const initialReorder = getInitialReorderState(editingItem);

  const [type, setType] = useState<ItemType>(editingItem?.type ?? "FINISHED_SKU");
  const [name, setName] = useState(editingItem?.name ?? "");
  const [baseUnit, setBaseUnit] = useState<BaseUnit>(
    editingItem?.base_unit ?? "PIECE"
  );
  const [priceRupees, setPriceRupees] = useState(
    editingItem ? (editingItem.default_price_paise / 100).toFixed(2) : ""
  );
  const [reorderInput, setReorderInput] = useState(initialReorder.input);
  const [reorderWeightUnit, setReorderWeightUnit] = useState<"KG" | "G">(
    initialReorder.weightUnit
  );
  const [packVolumeMl, setPackVolumeMl] = useState(
    editingItem?.pack_volume_ml !== null &&
      editingItem?.pack_volume_ml !== undefined
      ? String(editingItem.pack_volume_ml)
      : ""
  );
  const [shelfLifeMonths, setShelfLifeMonths] = useState(
    editingItem?.shelf_life_months !== null &&
      editingItem?.shelf_life_months !== undefined
      ? String(editingItem.shelf_life_months)
      : ""
  );
  const [isActive, setIsActive] = useState(editingItem?.is_active ?? true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose]);

  function handleTypeChange(nextType: ItemType) {
    setType(nextType);
    if (!isEdit) {
      setBaseUnit(DEFAULT_UNIT_BY_TYPE[nextType]);
    }
  }

  function handleBaseUnitChange(nextUnit: BaseUnit) {
    setBaseUnit(nextUnit);
    if (nextUnit === "GRAM") {
      setReorderWeightUnit("KG");
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsedPrice = Number(priceRupees || "0");
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Default price must be 0 or greater.");
      return;
    }

    const parsedReorder = Number(reorderInput || "0");
    if (!Number.isFinite(parsedReorder) || parsedReorder < 0) {
      setError("Reorder level must be 0 or greater.");
      return;
    }

    const reorderLevelQty =
      baseUnit === "GRAM" && reorderWeightUnit === "KG"
        ? Math.round(parsedReorder * 1000)
        : Math.round(parsedReorder);

    const payload = {
      ...(isEdit ? { sku: editingItem.sku } : {}),
      name: name.trim(),
      type,
      base_unit: baseUnit,
      density_grams_per_litre: isEdit
        ? editingItem.density_grams_per_litre
        : null,
      pack_volume_ml:
        showPackVolumeForType(type) && packVolumeMl.trim() !== ""
          ? Number(packVolumeMl)
          : null,
      shelf_life_months:
        showShelfLifeForType(type) && shelfLifeMonths.trim() !== ""
          ? Number(shelfLifeMonths)
          : null,
      default_price_paise: Math.round(parsedPrice * 100),
      hsn_code: isEdit ? editingItem.hsn_code : null,
      gst_rate_bps: isEdit ? editingItem.gst_rate_bps : 0,
      reorder_level_qty: reorderLevelQty,
      is_active: isActive,
    };

    setSubmitting(true);
    try {
      const endpoint = isEdit ? `/api/items/${editingItem.id}` : "/api/items";
      const method = isEdit ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        item?: ItemRow;
        items?: ItemRow[];
        summary?: ItemsSummary;
        error?: string;
      };

      if (!response.ok || !data.item || !data.items || !data.summary) {
        setError(data.error ?? "Failed to save item.");
        setSubmitting(false);
        return;
      }

      onSaved({
        item: data.item,
        items: data.items,
        summary: data.summary,
        mode: isEdit ? "edit" : "create",
      });
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving item.");
      setSubmitting(false);
    }
  }

  const skuPreview = `${SKU_PREFIX_BY_TYPE[type]}-###`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/40 backdrop-blur-[1px] transition-opacity"
        onClick={() => !submitting && onClose()}
      />

      {/* Slide-over Panel */}
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-stone-200 bg-[#faf8f3] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-stone-200 bg-white px-6 py-4">
          <div>
            <h2
              id="item-drawer-title"
              className="text-lg font-semibold text-stone-900"
            >
              {isEdit ? "Edit Inventory Item" : "Add New Inventory Item"}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {isEdit
                ? `Updating ${editingItem.sku}`
                : "SKU code is automatically generated and saved in PostgreSQL."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Auto-generated SKU banner (or existing SKU in Edit mode) */}
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs text-amber-950">
                <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                <span className="font-medium">
                  {isEdit ? "SKU Code" : "Auto-Generated SKU"}
                </span>
              </div>
              <span className="font-mono text-xs font-semibold text-amber-900">
                {isEdit ? editingItem.sku : `${skuPreview} (on save)`}
              </span>
            </div>

            {/* Item Type & Base Unit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="item-type"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Item Type *
                </label>
                <select
                  id="item-type"
                  value={type}
                  onChange={(e) => handleTypeChange(e.target.value as ItemType)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                >
                  {ITEM_TYPES.map((itemType) => (
                    <option key={itemType} value={itemType}>
                      {ITEM_TYPE_META[itemType].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Base Unit *
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-300 bg-white p-1">
                  {(["GRAM", "PIECE"] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => handleBaseUnitChange(unit)}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                        baseUnit === unit
                          ? "bg-[#1c241b] text-amber-50"
                          : "text-stone-600 hover:bg-stone-100"
                      }`}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Item Name */}
            <div>
              <label
                htmlFor="item-name"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Item Name *
              </label>
              <input
                id="item-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Chekku Groundnut Oil — 1L Bottle"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>

            {/* Price & Reorder Level */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="item-price"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Default Price (₹ / {baseUnit === "GRAM" ? "kg" : "pc"}) *
                </label>
                <input
                  id="item-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={priceRupees}
                  onChange={(e) => setPriceRupees(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm tabular-nums text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="item-reorder"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    Reorder Level (
                    {baseUnit === "GRAM" ? reorderWeightUnit.toLowerCase() : "pcs"})
                  </label>
                  {baseUnit === "GRAM" && (
                    <div className="flex rounded-md border border-stone-300 bg-white p-0.5 text-[10px] font-semibold">
                      {(["KG", "G"] as const).map((wu) => (
                        <button
                          key={wu}
                          type="button"
                          onClick={() => setReorderWeightUnit(wu)}
                          className={`rounded px-1.5 py-0.5 ${
                            reorderWeightUnit === wu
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
                  id="item-reorder"
                  type="number"
                  min="0"
                  step={baseUnit === "GRAM" && reorderWeightUnit === "KG" ? "0.1" : "1"}
                  value={reorderInput}
                  onChange={(e) => setReorderInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>
            </div>

            {/* Type-specific Technical Specs */}
            {(showPackVolumeForType(type) || showShelfLifeForType(type)) && (
              <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Pack & Shelf-Life Specifications (Optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {showPackVolumeForType(type) && (
                    <div>
                      <label
                        htmlFor="item-volume"
                        className="block text-xs font-medium text-stone-700 mb-1"
                      >
                        Pack Volume (ml)
                      </label>
                      <input
                        id="item-volume"
                        type="number"
                        min="1"
                        step="1"
                        value={packVolumeMl}
                        onChange={(e) => setPackVolumeMl(e.target.value)}
                        placeholder="1000"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>
                  )}

                  {showShelfLifeForType(type) && (
                    <div>
                      <label
                        htmlFor="item-shelf"
                        className="block text-xs font-medium text-stone-700 mb-1"
                      >
                        Shelf Life (months)
                      </label>
                      <input
                        id="item-shelf"
                        type="number"
                        min="1"
                        step="1"
                        value={shelfLifeMonths}
                        onChange={(e) => setShelfLifeMonths(e.target.value)}
                        placeholder="9"
                        className="w-full rounded-xl border border-stone-300 bg-stone-50/50 px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-amber-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Active Status */}
            <label className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 cursor-pointer">
              <div>
                <span className="block text-sm font-medium text-stone-900">
                  Active in Catalog
                </span>
                <span className="block text-xs text-stone-500">
                  Inactive items stay in history but can be filtered out.
                </span>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 accent-amber-700"
              />
            </label>
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-stone-200 bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1c241b] px-5 py-2.5 text-xs font-semibold text-amber-50 shadow-xs transition hover:bg-[#2a3628] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {submitting
                  ? "Saving..."
                  : isEdit
                  ? "Save Changes"
                  : "Create Item"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
