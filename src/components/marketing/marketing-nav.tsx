"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/auth-context";

const anchors = [
  { href: "#overview", label: "Overview" },
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#ai-capabilities", label: "AI Capabilities" },
];

export function MarketingNav() {
  const { user, loading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#050608]/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-lg py-1 text-white focus-visible:outline-offset-4"
        >
          <span
            aria-hidden="true"
            className="relative flex h-7 w-7 items-center justify-center rounded-full border border-[#4FD1FF]/40 bg-[#246BFD]/20 shadow-[0_0_20px_rgba(36,107,253,0.45)]"
          >
            <span className="h-2 w-2 rounded-full bg-[#4FD1FF]" />
          </span>
          <span className="font-mono text-base font-semibold tracking-tight text-white">
            Life<span className="text-[#4FD1FF]">OS</span>
          </span>
        </Link>

        <nav aria-label="Homepage sections" className="hidden items-center gap-7 md:flex">
          {anchors.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#C5CDE0] transition-colors hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {!loading && user ? (
            <Link href="/dashboard" className="lifeos-btn-primary">
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="lifeos-btn-secondary">
                Sign In
              </Link>
              <Link href="/register" className="lifeos-btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-marketing-menu"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="mobile-marketing-menu"
          className="border-t border-white/10 bg-[#050608]/95 px-4 pb-5 pt-3 backdrop-blur-xl md:hidden"
        >
          <nav aria-label="Mobile sections" className="flex flex-col gap-1">
            {anchors.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#C5CDE0] hover:bg-white/5 hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-4">
            {!loading && user ? (
              <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="lifeos-btn-primary w-full">
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileOpen(false)} className="lifeos-btn-secondary w-full">
                  Sign In
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className="lifeos-btn-primary w-full">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
