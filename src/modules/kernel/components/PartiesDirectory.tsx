"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Store,
  Truck,
  Users,
  X,
} from "lucide-react";
import { formatPaiseToINR } from "@/core/utils/format";
import { ErpSidebarLayout } from "./ErpSidebarLayout";
import { PartyFormDrawer } from "./PartyFormDrawer";
import type {
  PartiesSummary,
  PartyRoleFilter,
  PartyRow,
  PublicUser,
} from "../types";

interface PartiesDirectoryProps {
  user: PublicUser;
  initialParties: PartyRow[];
  initialSummary: PartiesSummary;
}

const ROLE_FILTERS: Array<{ value: PartyRoleFilter; label: string }> = [
  { value: "ALL", label: "All Parties" },
  { value: "SUPPLIER", label: "Suppliers" },
  { value: "CUSTOMER", label: "Customers" },
  { value: "JOB_WORK", label: "Job-Work Clients" },
];

function RoleBadges({ party }: { party: PartyRow }) {
  return (
    <div className="flex flex-wrap gap-1">
      {party.is_supplier && (
        <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
          Supplier
        </span>
      )}
      {party.is_customer && (
        <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-900">
          Customer
        </span>
      )}
      {party.is_job_work_client && (
        <span className="inline-flex items-center rounded-full border border-sky-300 bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-900">
          Job-Work
        </span>
      )}
    </div>
  );
}

export function PartiesDirectory({
  user,
  initialParties,
  initialSummary,
}: PartiesDirectoryProps) {
  const router = useRouter();
  const [parties, setParties] = useState<PartyRow[]>(initialParties);
  const [summary, setSummary] = useState<PartiesSummary>(initialSummary);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<PartyRoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<PartyRow | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const filteredParties = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parties.filter((party) => {
      if (roleFilter === "SUPPLIER" && !party.is_supplier) return false;
      if (roleFilter === "CUSTOMER" && !party.is_customer) return false;
      if (roleFilter === "JOB_WORK" && !party.is_job_work_client) return false;
      if (statusFilter === "ACTIVE" && !party.is_active) return false;
      if (statusFilter === "INACTIVE" && party.is_active) return false;

      if (q) {
        const matchesName = party.name.toLowerCase().includes(q);
        const matchesPhone = (party.phone ?? "").toLowerCase().includes(q);
        const matchesGstin = (party.gstin ?? "").toLowerCase().includes(q);
        const matchesAddr = (party.address ?? "").toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesGstin && !matchesAddr) {
          return false;
        }
      }
      return true;
    });
  }, [parties, search, roleFilter, statusFilter]);

  async function handleRefresh() {
    setRefreshing(true);
    setFetchError(null);
    try {
      const response = await fetch("/api/parties", { cache: "no-store" });
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      const data = (await response.json()) as {
        parties?: PartyRow[];
        summary?: PartiesSummary;
        error?: string;
      };
      if (!response.ok || !data.parties || !data.summary) {
        setFetchError(data.error ?? "Could not refresh parties.");
        return;
      }
      setParties(data.parties);
      setSummary(data.summary);
    } catch {
      setFetchError("Network error while refreshing parties.");
    } finally {
      setRefreshing(false);
    }
  }

  function openCreateDrawer() {
    setEditingParty(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(party: PartyRow) {
    setEditingParty(party);
    setDrawerOpen(true);
  }

  function handleSaved(payload: {
    party: PartyRow;
    parties: PartyRow[];
    summary: PartiesSummary;
    mode: "create" | "edit";
  }) {
    setParties(payload.parties);
    setSummary(payload.summary);
    setFetchError(null);
    setNotice(
      payload.mode === "create"
        ? `Added party "${payload.party.name}".`
        : `Updated party "${payload.party.name}".`
    );
  }

  async function handleToggleActive(party: PartyRow) {
    setTogglingId(party.id);
    setFetchError(null);
    try {
      const response = await fetch(`/api/parties/${party.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !party.is_active }),
      });

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        party?: PartyRow;
        parties?: PartyRow[];
        summary?: PartiesSummary;
        error?: string;
      };

      if (!response.ok || !data.party || !data.parties || !data.summary) {
        setFetchError(data.error ?? "Could not update party status.");
        return;
      }

      setParties(data.parties);
      setSummary(data.summary);
      setNotice(
        `"${data.party.name}" marked ${
          data.party.is_active ? "active" : "inactive"
        }.`
      );
    } catch {
      setFetchError("Network error while updating party status.");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <ErpSidebarLayout user={user}>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
              Parties Directory
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Unified registry of raw seed suppliers, retail/B2B customers, and
              job-work clients from the{" "}
              <code className="rounded bg-stone-200/70 px-1.5 py-0.5 font-mono text-xs text-stone-800">
                parties
              </code>{" "}
              table.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-2xs transition hover:border-amber-500 hover:bg-amber-50/40 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Refreshing..." : "Refresh from DB"}</span>
            </button>

            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c241b] px-4 py-2 text-xs font-semibold text-amber-50 shadow-xs transition hover:bg-[#2a3628]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Party</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <section
          aria-label="Parties summary"
          className="mb-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4"
        >
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">Active Parties</span>
              <Users className="h-4 w-4 text-amber-700" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.activeParties}
              <span className="ml-1.5 text-xs font-normal text-stone-500">
                / {summary.totalParties} total
              </span>
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">Raw Seed Suppliers</span>
              <Truck className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.suppliers}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">B2B & Retail Customers</span>
              <Store className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.customers}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-stone-500">
              <span className="text-xs font-medium">Job-Work Clients</span>
              <Briefcase className="h-4 w-4 text-sky-700" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
              {summary.jobWorkClients}
            </p>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        <section className="mb-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, phone, GSTIN, or city..."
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

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-stone-500">Status:</span>
              {(["ALL", "ACTIVE", "INACTIVE"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    statusFilter === status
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
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-stone-100 pt-3">
            {ROLE_FILTERS.map((filter) => {
              const active = roleFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setRoleFilter(filter.value)}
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

        {fetchError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {fetchError}
          </div>
        )}

        {/* Parties Table */}
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
          {filteredParties.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Users className="mx-auto h-9 w-9 text-stone-300" />
              <h3 className="mt-3 text-sm font-semibold text-stone-900">
                No matching parties found
              </h3>
              <p className="mt-1 text-xs text-stone-500">
                {parties.length === 0
                  ? "Your parties table is empty. Click Add Party to register a supplier, customer, or job-work client."
                  : "Try clearing your search query or switching the role filter."}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <th className="px-5 py-3.5">Party Name & Address</th>
                      <th className="px-4 py-3.5">Roles</th>
                      <th className="px-4 py-3.5">Phone</th>
                      <th className="px-4 py-3.5">State / GSTIN</th>
                      <th className="px-4 py-3.5 text-right">Credit Limit</th>
                      <th className="px-4 py-3.5 text-right">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredParties.map((party) => (
                      <tr
                        key={party.id}
                        className="transition-colors hover:bg-amber-50/35"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-stone-900">
                            {party.name}
                          </div>
                          {party.address && (
                            <div className="mt-0.5 flex items-center gap-1 text-xs text-stone-500">
                              <MapPin className="h-3 w-3 shrink-0 text-stone-400" />
                              <span className="truncate max-w-xs">
                                {party.address}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <RoleBadges party={party} />
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs text-stone-700">
                          {party.phone ?? "—"}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="font-mono text-xs text-stone-800">
                            {party.gstin ?? "Unregistered"}
                          </div>
                          <div className="text-[11px] text-stone-500">
                            State {party.state_code}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap text-stone-800">
                          {party.credit_limit_paise === 0
                            ? "—"
                            : formatPaiseToINR(party.credit_limit_paise)}
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {party.is_active ? (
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
                              onClick={() => openEditDrawer(party)}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 transition hover:border-amber-400 hover:bg-amber-50/50"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(party)}
                              disabled={togglingId === party.id}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                                party.is_active
                                  ? "border-stone-200 bg-white text-stone-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              }`}
                            >
                              <Power className="h-3 w-3" />
                              <span>
                                {party.is_active ? "Deactivate" : "Activate"}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="divide-y divide-stone-100 md:hidden">
                {filteredParties.map((party) => (
                  <div key={party.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-stone-900">
                          {party.name}
                        </div>
                        {party.phone && (
                          <div className="mt-0.5 flex items-center gap-1 font-mono text-xs text-stone-600">
                            <Phone className="h-3 w-3 text-stone-400" />
                            <span>{party.phone}</span>
                          </div>
                        )}
                      </div>
                      <RoleBadges party={party} />
                    </div>

                    {party.address && (
                      <p className="text-xs text-stone-500">{party.address}</p>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs text-stone-600">
                      <div>
                        <span className="text-stone-400">GSTIN: </span>
                        <span className="font-mono">
                          {party.gstin ?? "Unregistered"}
                        </span>
                      </div>
                      <div>
                        <span className="text-stone-400">Credit: </span>
                        <span className="tabular-nums font-medium text-stone-900">
                          {party.credit_limit_paise === 0
                            ? "—"
                            : formatPaiseToINR(party.credit_limit_paise)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditDrawer(party)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(party)}
                        disabled={togglingId === party.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 disabled:opacity-50"
                      >
                        <Power className="h-3 w-3" />
                        <span>
                          {party.is_active ? "Deactivate" : "Activate"}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-stone-200 bg-stone-50/70 px-5 py-3 text-xs text-stone-500">
                <span>
                  Showing{" "}
                  <strong className="text-stone-800">
                    {filteredParties.length}
                  </strong>{" "}
                  of <strong className="text-stone-800">{parties.length}</strong>{" "}
                  parties
                </span>
                <span className="hidden sm:inline">
                  Receivables & payables khata unlock in Module 6 (accounts/)
                </span>
              </div>
            </>
          )}
        </section>
      </main>

      {drawerOpen && (
        <PartyFormDrawer
          key={editingParty?.id ?? "new"}
          editingParty={editingParty}
          onClose={() => setDrawerOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </ErpSidebarLayout>
  );
}
