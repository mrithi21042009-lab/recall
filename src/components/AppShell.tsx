"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Network,
  Search,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import type { SystemStatus } from "@/types/echo";

interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dashboard",
    description: "Memory overview",
    icon: LayoutDashboard,
  },
  {
    href: "/upload",
    label: "Knowledge Upload",
    description: "Ingest docs & text",
    icon: UploadCloud,
  },
  {
    href: "/chat",
    label: "Ask ECHO",
    description: "Grounded AI chat",
    icon: MessageSquareText,
  },
  {
    href: "/forgotten-knowledge",
    label: "Forgotten Knowledge",
    description: "Problem discovery",
    icon: Sparkles,
  },
  {
    href: "/timeline",
    label: "Memory Timeline",
    description: "Events & decisions",
    icon: Clock,
  },
  {
    href: "/connections",
    label: "Knowledge Connections",
    description: "Relationship graph",
    icon: Network,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [status, setStatus] = useState<SystemStatus | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setStatus(data);
      })
      .catch(() => {
        // Keep silent if health check fails during navigation
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) return;
    router.push(`/chat?q=${encodeURIComponent(trimmed)}`);
    setQuickQuery("");
    setMobileOpen(false);
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-sky-400/10">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 min-w-0"
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-500 via-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/30 shrink-0">
            <BrainCircuit className="h-5 w-5 text-white" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-white truncate">
                ECHO AI
              </div>
              <div className="text-[11px] text-sky-300/80 truncate">
                Organizational Memory
              </div>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation links */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${
                isActive
                  ? "bg-gradient-to-r from-blue-600/25 via-sky-500/15 to-transparent text-white border border-sky-400/30 shadow-sm shadow-blue-900/30"
                  : "text-slate-300 hover:text-white hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive
                    ? "text-sky-400"
                    : "text-slate-400 group-hover:text-sky-300"
                }`}
              />
              {(!collapsed || isMobile) && (
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {item.description}
                  </div>
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Environment status footer */}
      {(!collapsed || isMobile) && (
        <div className="p-3 m-3 rounded-xl bg-slate-900/75 border border-sky-400/15 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium">System Mode</span>
            {status?.demo_mode ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/30">
                Demo Mode
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                Live Cloud
              </span>
            )}
          </div>
          <div className="space-y-1 text-[11px] text-slate-400">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Database className="h-3 w-3 text-sky-400" />
                Supabase pgvector
              </span>
              <span
                className={
                  status?.supabase_configured
                    ? "text-emerald-300"
                    : "text-amber-300"
                }
              >
                {status?.supabase_configured ? "Connected" : "Demo Store"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Cpu className="h-3 w-3 text-indigo-400" />
                Google Gemini AI
              </span>
              <span
                className={
                  status?.gemini_configured
                    ? "text-emerald-300"
                    : "text-amber-300"
                }
              >
                {status?.gemini_configured ? "Connected" : "Fallback"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex echo-backdrop text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-sky-400/10 bg-[#070d1f]/90 backdrop-blur-xl transition-all duration-200 ${
          collapsed ? "w-[74px]" : "w-68"
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#070d1f] border-r border-sky-400/15 z-10 h-full">
            <SidebarContent isMobile />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-sky-400/10 bg-[#060b1a]/85 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-300 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form
              onSubmit={handleHeaderSearch}
              className="relative flex-1 max-w-xl"
            >
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sky-400/80 pointer-events-none" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Ask your organization's memory..."
                className="w-full h-10 pl-10 pr-20 rounded-xl bg-slate-900/75 border border-sky-400/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400/60 focus:ring-2 focus:ring-sky-500/20 transition-all"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white transition-colors"
              >
                Ask
              </button>
            </form>
          </div>

          <div className="hidden sm:flex items-center gap-2.5">
            <Link
              href="/forgotten-knowledge"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-500/15 text-indigo-200 border border-indigo-400/30 hover:bg-indigo-500/25 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
              Discover Forgotten Knowledge
            </Link>
            <Link
              href="/upload"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-sky-500/15 text-sky-200 border border-sky-400/30 hover:bg-sky-500/25 transition-colors"
            >
              <UploadCloud className="h-3.5 w-3.5 text-sky-300" />
              Upload
            </Link>
          </div>
        </header>

        {/* Demo Mode Banner (when API credentials are not configured) */}
        {status?.demo_mode && (
          <div className="px-4 sm:px-6 py-2.5 bg-amber-500/10 border-b border-amber-400/20 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="font-semibold text-amber-100">
                Demo Mode Active:
              </strong>{" "}
              {!status.supabase_configured && !status.gemini_configured
                ? "Supabase and Gemini API keys are not configured. Running with clearly labelled sample data and local grounded fallback."
                : !status.supabase_configured
                  ? "Supabase credentials are not configured. Using local in-memory demonstration store."
                  : "Gemini API key is not configured. Using deterministic grounded synthesis instead of live LLM generation."}
            </div>
            <span className="text-[11px] text-amber-300/90 font-mono">
              Configure .env.local for full Cloud + Gemini mode
            </span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
