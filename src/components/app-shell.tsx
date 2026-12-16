"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  Calendar,
  CalendarClock,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  Tags,
  Target,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { apiFetch } from "@/lib/api";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/appointments", label: "Appointments", icon: CalendarClock },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/assistant", label: "AI Assistant", icon: Sparkles },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const refresh = () =>
      apiFetch<{ count: number }>("/api/notifications/unread-count")
        .then((result) => {
          if (active) setUnreadCount(result.count);
        })
        .catch(() => undefined);
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    const polling = window.setInterval(() => {
      void refresh();
    }, 30000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearInterval(polling);
    };
  }, [user]);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen items-center justify-center bg-[#050608] text-sm text-[#8F9BB3]"
      >
        Loading your workspace…
      </div>
    );
  }
  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#050608] text-white">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md border border-[#4FD1FF]/40 bg-[#0F131C] px-4 py-3 text-sm font-medium text-white shadow-lg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex max-w-7xl">
        <aside
          aria-label="Sidebar"
          className="hidden min-h-screen w-64 shrink-0 border-r border-white/10 bg-[#0B0D12]/90 p-5 backdrop-blur-xl md:block"
        >
          <div className="mb-8 flex items-center justify-between">
            <Link href="/" className="group flex items-center gap-2.5 rounded-lg py-1">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[#4FD1FF]/40 bg-[#246BFD]/20 shadow-[0_0_18px_rgba(36,107,253,0.4)]"
              >
                <span className="h-2 w-2 rounded-full bg-[#4FD1FF]" />
              </span>
              <span>
                <span className="block font-mono text-base font-semibold tracking-tight text-white">
                  Life<span className="text-[#4FD1FF]">OS</span>
                </span>
                <span className="block text-[11px] text-[#8F9BB3]">Personal management</span>
              </span>
            </Link>
          </div>

          <nav aria-label="Main navigation" className="space-y-1">
            {nav.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === "/tasks" && pathname.startsWith("/tasks/")) ||
                (item.href === "/goals" && pathname.startsWith("/goals/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-10 items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "border border-[#246BFD]/45 bg-[#246BFD]/18 text-white shadow-[0_0_24px_-10px_rgba(36,107,253,0.75)]"
                      : "border border-transparent text-[#C5CDE0] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      aria-hidden="true"
                      className={`h-4 w-4 ${active ? "text-[#4FD1FF]" : "text-[#8F9BB3]"}`}
                    />
                    {item.label}
                  </span>
                  {item.href === "/notifications" && unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} unread`}
                      className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                        active
                          ? "bg-[#4FD1FF]/20 text-[#BAE6FD]"
                          : "border border-[#246BFD]/35 bg-[#246BFD]/20 text-[#BAE6FD]"
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0B0D12]/80 px-4 py-4 backdrop-blur-xl md:px-6">
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wider text-[#8F9BB3]">Signed in as</div>
              <div className="break-words text-sm font-medium text-white">
                {user.name} <span className="text-[#8F9BB3]">({user.email})</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Link href="/" className="lifeos-btn-secondary hidden px-3 py-2 text-xs sm:inline-flex">
                Home
              </Link>
              <button onClick={logout} className="lifeos-btn-secondary shrink-0 px-3 py-2 text-sm">
                <LogOut className="h-4 w-4 text-[#8F9BB3]" aria-hidden="true" />
                Log out
              </button>
            </div>
          </header>

          <nav
            aria-label="Main navigation"
            className="flex gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0B0D12]/90 px-3 py-2 md:hidden"
          >
            {nav.map((item) => {
              const active =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === "/tasks" && pathname.startsWith("/tasks/")) ||
                (item.href === "/goals" && pathname.startsWith("/goals/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-10 shrink-0 items-center rounded-lg px-3 py-2 text-xs font-medium ${
                    active
                      ? "border border-[#246BFD]/45 bg-[#246BFD]/20 text-white"
                      : "text-[#C5CDE0] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                  {item.href === "/notifications" && unreadCount > 0 ? ` (${unreadCount})` : ""}
                </Link>
              );
            })}
          </nav>

          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 p-4 outline-none md:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
