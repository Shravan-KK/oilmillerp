"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Droplets,
  Factory,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptIndianRupee,
  ShoppingBag,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { USER_ROLE_LABELS } from "@/core/utils/format";
import type { PublicUser } from "../types";

interface ErpSidebarLayoutProps {
  user: PublicUser;
  children: ReactNode;
}

const ACTIVE_NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    sublabel: "Mill overview & alerts",
    icon: LayoutDashboard,
  },
  {
    href: "/inventory",
    label: "Inventory",
    sublabel: "Stock, lots & item master",
    icon: Layers,
  },
  {
    href: "/parties",
    label: "Parties Directory",
    sublabel: "Suppliers, buyers & job-work",
    icon: Users,
  },
] as const;

const UPCOMING_MODULES = [
  { label: "Procurement", moduleCode: "Mod 1", icon: ShoppingBag },
  { label: "Crushing Batches", moduleCode: "Mod 2", icon: Factory },
  { label: "Packaging & BOM", moduleCode: "Mod 3", icon: PackageCheck },
  { label: "Sales & POS", moduleCode: "Mod 4", icon: ReceiptIndianRupee },
  { label: "Accounts & Khata", moduleCode: "Mod 6", icon: Landmark },
] as const;

interface SidebarContentProps {
  user: PublicUser;
  pathname: string;
  collapsed: boolean;
  loggingOut: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  onLogout: () => void;
}

function SidebarContent({
  user,
  pathname,
  collapsed,
  loggingOut,
  onToggleCollapse,
  onNavigate,
  onLogout,
}: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col bg-[#192218] text-stone-100">
      {/* Brand Header */}
      <div
        className={`flex items-center border-b border-white/10 px-4 py-4 ${collapsed ? "justify-center" : "justify-between"
          }`}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 min-w-0"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/35">
            <Droplets className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">
                Marachekku ERP
              </p>
              <p className="truncate text-[11px] text-stone-400">
                Cold-Pressed Oil Mill
              </p>
            </div>
          )}
        </Link>

        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex rounded-lg p-1.5 text-stone-400 transition hover:bg-white/10 hover:text-white"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {onToggleCollapse && collapsed && (
        <div className="hidden lg:flex justify-center border-b border-white/10 py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-white/10 hover:text-white"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          {!collapsed && (
            <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-400/90">
              Active Modules
            </p>
          )}
          <nav aria-label="Main navigation" className="space-y-1">
            {ACTIVE_NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${collapsed ? "justify-center" : ""
                    } ${active
                      ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/35"
                      : "text-stone-300 hover:bg-white/8 hover:text-white"
                    }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active
                      ? "text-amber-400"
                      : "text-stone-400 group-hover:text-stone-200"
                      }`}
                  />
                  {!collapsed && (
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {item.label}
                      </p>
                      <p className="truncate text-[11px] text-stone-400">
                        {item.sublabel}
                      </p>
                    </div>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Upcoming Modules Roadmap */}
        <div>
          {!collapsed && (
            <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
              Planned Modules
            </p>
          )}
          <div className="space-y-1">
            {UPCOMING_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.label}
                  title={
                    collapsed
                      ? `${mod.label} (${mod.moduleCode} — coming soon)`
                      : undefined
                  }
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-stone-500 ${collapsed ? "justify-center" : ""
                    }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 shrink-0 text-stone-600" />
                    {!collapsed && (
                      <span className="truncate text-xs font-medium">
                        {mod.label}
                      </span>
                    )}
                  </div>
                  {!collapsed && (
                    <span className="shrink-0 rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] text-stone-500">
                      {mod.moduleCode}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* User Footer */}
      <div className="border-t border-white/10 p-3 space-y-2">
        {!collapsed && (
          <div className="flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <UserCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-stone-400">
                {USER_ROLE_LABELS[user.role]} · {user.phone}
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          title={collapsed ? "Sign out" : undefined}
          className={`flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-stone-200 transition hover:bg-white/10 hover:text-white disabled:opacity-50 ${collapsed ? "justify-center" : "justify-center"
            }`}
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {!collapsed && (
            <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
          )}
        </button>
      </div>
    </div>
  );
}

export function ErpSidebarLayout({ user, children }: ErpSidebarLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#faf8f3] text-[#1c241b]">
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block lg:shrink-0 lg:sticky lg:top-0 lg:h-screen transition-[width] duration-200 ${collapsed ? "lg:w-20" : "lg:w-64"
          }`}
      >
        <SidebarContent
          user={user}
          pathname={pathname}
          collapsed={collapsed}
          loggingOut={loggingOut}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200/90 bg-[#faf8f3]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-800 shadow-2xs"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1c241b] text-amber-400">
              <Droplets className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900 leading-tight">
                Marachekku ERP
              </p>
              <p className="text-[11px] text-stone-500 leading-tight">
                {user.name}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3.5 z-20 rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent
              user={user}
              pathname={pathname}
              collapsed={false}
              loggingOut={loggingOut}
              onNavigate={() => setMobileOpen(false)}
              onLogout={handleLogout}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
