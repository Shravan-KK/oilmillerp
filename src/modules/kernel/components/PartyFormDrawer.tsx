"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { INDIAN_STATE_CODES } from "@/modules/kernel/parties.validation";
import type { PartiesSummary, PartyRow } from "@/modules/kernel/types";

interface PartyFormDrawerProps {
  editingParty: PartyRow | null;
  onClose: () => void;
  onSaved: (payload: {
    party: PartyRow;
    parties: PartyRow[];
    summary: PartiesSummary;
    mode: "create" | "edit";
  }) => void;
}

export function PartyFormDrawer({
  editingParty,
  onClose,
  onSaved,
}: PartyFormDrawerProps) {
  const isEdit = editingParty !== null;

  const [name, setName] = useState(editingParty?.name ?? "");
  const [phone, setPhone] = useState(editingParty?.phone ?? "");
  const [address, setAddress] = useState(editingParty?.address ?? "");
  const [stateCode, setStateCode] = useState(editingParty?.state_code ?? "33");
  const [gstin, setGstin] = useState(editingParty?.gstin ?? "");
  const [isSupplier, setIsSupplier] = useState(
    editingParty?.is_supplier ?? false
  );
  const [isCustomer, setIsCustomer] = useState(
    editingParty?.is_customer ?? true
  );
  const [isJobWorkClient, setIsJobWorkClient] = useState(
    editingParty?.is_job_work_client ?? false
  );
  const [creditLimitRupees, setCreditLimitRupees] = useState(
    editingParty ? (editingParty.credit_limit_paise / 100).toFixed(2) : "0"
  );
  const [isActive, setIsActive] = useState(editingParty?.is_active ?? true);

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

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!isSupplier && !isCustomer && !isJobWorkClient) {
      setError(
        "Select at least one role: Supplier, Customer, or Job-Work Client."
      );
      return;
    }

    const parsedCredit = Number(creditLimitRupees || "0");
    if (!Number.isFinite(parsedCredit) || parsedCredit < 0) {
      setError("Credit limit must be 0 or greater.");
      return;
    }

    const payload = {
      name: name.trim(),
      phone: phone.trim() || null,
      address: address.trim() || null,
      state_code: stateCode,
      gstin: gstin.trim().toUpperCase() || null,
      is_supplier: isSupplier,
      is_customer: isCustomer,
      is_job_work_client: isJobWorkClient,
      credit_limit_paise: Math.round(parsedCredit * 100),
      is_active: isActive,
    };

    setSubmitting(true);
    try {
      const endpoint = isEdit
        ? `/api/parties/${editingParty.id}`
        : "/api/parties";
      const method = isEdit ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        party?: PartyRow;
        parties?: PartyRow[];
        summary?: PartiesSummary;
        error?: string;
      };

      if (!response.ok || !data.party || !data.parties || !data.summary) {
        setError(data.error ?? "Failed to save party.");
        setSubmitting(false);
        return;
      }

      onSaved({
        party: data.party,
        parties: data.parties,
        summary: data.summary,
        mode: isEdit ? "edit" : "create",
      });
      setSubmitting(false);
      onClose();
    } catch {
      setError("Network error while saving party.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="party-drawer-title"
    >
      <div
        className="fixed inset-0 bg-stone-950/40 backdrop-blur-[1px] transition-opacity"
        onClick={() => !submitting && onClose()}
      />

      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-stone-200 bg-[#faf8f3] shadow-2xl">
        <div className="flex items-start justify-between border-b border-stone-200 bg-white px-6 py-4">
          <div>
            <h2
              id="party-drawer-title"
              className="text-lg font-semibold text-stone-900"
            >
              {isEdit ? "Edit Party" : "Add New Party"}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {isEdit
                ? `Updating ${editingParty.name}`
                : "Register a raw seed supplier, wholesale/retail customer, or job-work client."}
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

            {/* Party Name */}
            <div>
              <label
                htmlFor="party-name"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Party / Business Name *
              </label>
              <input
                id="party-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Pollachi Groundnut Farmers Co-op"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>

            {/* Roles */}
            <div>
              <span className="block text-xs font-semibold text-stone-700 mb-1.5">
                Party Roles *{" "}
                <span className="font-normal text-stone-500">
                  (select one or more)
                </span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition ${
                    isSupplier
                      ? "border-amber-600 bg-amber-50 text-amber-950"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSupplier}
                    onChange={(e) => setIsSupplier(e.target.checked)}
                    className="h-4 w-4 rounded accent-amber-700"
                  />
                  <span>Supplier</span>
                </label>

                <label
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition ${
                    isCustomer
                      ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isCustomer}
                    onChange={(e) => setIsCustomer(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-700"
                  />
                  <span>Customer</span>
                </label>

                <label
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition ${
                    isJobWorkClient
                      ? "border-sky-600 bg-sky-50 text-sky-950"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isJobWorkClient}
                    onChange={(e) => setIsJobWorkClient(e.target.checked)}
                    className="h-4 w-4 rounded accent-sky-700"
                  />
                  <span>Job-Work</span>
                </label>
              </div>
            </div>

            {/* Phone & State Code */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="party-phone"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Phone Number
                </label>
                <input
                  id="party-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9842233003"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="party-state"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  State Code *
                </label>
                <select
                  id="party-state"
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                >
                  {INDIAN_STATE_CODES.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* GSTIN & Credit Limit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="party-gstin"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  GSTIN (Optional)
                </label>
                <input
                  id="party-gstin"
                  type="text"
                  maxLength={15}
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="33AABCP1234A1Z5"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 font-mono text-sm uppercase text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="party-credit"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Credit Limit (₹)
                </label>
                <input
                  id="party-credit"
                  type="number"
                  min="0"
                  step="1"
                  value={creditLimitRupees}
                  onChange={(e) => setCreditLimitRupees(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm tabular-nums text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                />
              </div>
            </div>

            {/* Address */}
            <div>
              <label
                htmlFor="party-address"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Address
              </label>
              <textarea
                id="party-address"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, Town / Taluk, District - PIN"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
            </div>

            {/* Active Status */}
            <label className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 cursor-pointer">
              <div>
                <span className="block text-sm font-medium text-stone-900">
                  Active Party
                </span>
                <span className="block text-xs text-stone-500">
                  Inactive parties stay in past bills and khata history.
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
                  : "Create Party"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
