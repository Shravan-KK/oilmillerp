"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Phone,
  ShieldCheck,
} from "lucide-react";

const SEED_ACCOUNTS = [
  { role: "Owner", name: "Senthil Kumar", phone: "9840011223", pass: "Owner@123" },
  { role: "Operator", name: "Murugan V", phone: "9840022334", pass: "Operator@123" },
  { role: "Cashier", name: "Kavitha R", phone: "9840033445", pass: "Cashier@123" },
] as const;

export function LoginForm() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!phone.trim() || !password) {
      setError("Please enter both your phone number and password.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim(), password }),
      });

      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? "Sign-in failed. Please verify your credentials.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while connecting to the server.");
      setLoading(false);
    }
  }

  function fillDemoAccount(demoPhone: string, demoPassword: string) {
    setPhone(demoPhone);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 mb-4">
          <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
          <span>Module 0 · Kernel Authentication</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1c241b]">
          Sign in to your mill
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          Use your registered staff phone number and password to access the inventory catalog.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="phone"
            className="block text-sm font-medium text-stone-800 mb-1.5"
          >
            Phone Number
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              id="phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9840011223"
              className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 placeholder:text-stone-400 shadow-xs transition focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-stone-800 mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-11 text-sm text-stone-900 placeholder:text-stone-400 shadow-xs transition focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-stone-400 hover:text-stone-700 transition"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#1c241b] px-4 py-3 text-sm font-semibold text-amber-50 shadow-sm transition hover:bg-[#2a3628] focus:outline-none focus:ring-2 focus:ring-amber-600/40 disabled:cursor-not-allowed disabled:opacity-65"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Authenticating...</span>
            </>
          ) : (
            <>
              <span>Sign in to Dashboard</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </form>

      <div className="mt-8 rounded-2xl border border-stone-200/90 bg-white/80 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2.5">
          Quick-fill Seeded Accounts
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {SEED_ACCOUNTS.map((acct) => (
            <button
              key={acct.phone}
              type="button"
              onClick={() => fillDemoAccount(acct.phone, acct.pass)}
              className="flex flex-col items-start rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-left transition hover:border-amber-400 hover:bg-amber-50/60"
            >
              <span className="text-xs font-semibold text-stone-900">{acct.role}</span>
              <span className="text-[11px] text-stone-500 truncate w-full">{acct.name}</span>
              <span className="mt-1 font-mono text-[10px] text-amber-800">{acct.phone}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
