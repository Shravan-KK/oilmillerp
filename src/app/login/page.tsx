import { redirect } from "next/navigation";
import { Droplets, Layers, Scale } from "lucide-react";
import { getCurrentUser } from "@/core/auth/session";
import { LoginForm } from "@/modules/kernel/components/LoginForm";

export const dynamic = "force-dynamic";

const MODULES = [
  { name: "0. Kernel (Users & Items)", active: true },
  { name: "1. Procurement", active: false },
  { name: "2. Production (Chekku)", active: false },
  { name: "3. Packaging & BOM", active: false },
  { name: "4. Sales & POS", active: false },
  { name: "5. Inventory Ledger", active: false },
  { name: "6. Accounts", active: false },
];

export default async function LoginPage() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }

  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#faf8f3]">
      {/* Left Brand & Architecture Panel */}
      <section className="relative overflow-hidden bg-[#192218] px-6 py-10 text-stone-100 sm:px-10 lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-amber-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-600/15 blur-3xl"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 ring-1 ring-amber-400/35 text-amber-400">
              <Droplets className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">
                Marachekku ERP
              </p>
              <p className="text-sm font-medium text-stone-300">
                Cold-Pressed Oil Mill System
              </p>
            </div>
          </div>

          <h1 className="mt-10 text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-white">
            Pure cold-pressed operations, tracked to the gram.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-stone-300/90">
            Designed around integer-gram precision, paise-exact accounting, and
            modular PostgreSQL tables without ORM overhead.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3 max-w-md">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <Scale className="h-4 w-4 text-amber-400" />
              <p className="mt-2 text-xs font-semibold text-white">Gram & Piece Units</p>
              <p className="mt-0.5 text-[11px] text-stone-400">
                Zero floating-point drift across seeds, bulk oil, and SKUs.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <Layers className="h-4 w-4 text-amber-400" />
              <p className="mt-2 text-xs font-semibold text-white">Modular Core</p>
              <p className="mt-0.5 text-[11px] text-stone-400">
                Direct SQL via pg.Client with clean module boundaries.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-white/10">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-3">
            Modular Rollout Status
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MODULES.map((mod) => (
              <span
                key={mod.name}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  mod.active
                    ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40"
                    : "bg-white/5 text-stone-400 ring-1 ring-white/10"
                }`}
              >
                {mod.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Right Sign-In Form */}
      <section className="flex items-center justify-center px-6 py-12 sm:px-10 lg:col-span-7">
        <LoginForm />
      </section>
    </main>
  );
}
