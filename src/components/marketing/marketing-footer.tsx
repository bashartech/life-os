"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth-context";

export function MarketingFooter() {
  const { user, loading } = useAuth();

  return (
    <footer className="border-t border-white/10 bg-[#050608] py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <Link href="/" className="font-mono text-sm font-semibold tracking-tight text-white">
            Life<span className="text-[#4FD1FF]">OS</span>
          </Link>
          <p className="mt-1 text-xs text-[#8F9BB3]">
            Personal operating system for goals, milestones, tasks, schedules, and review-first AI.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-sm text-[#C5CDE0]">
          <a href="#overview" className="hover:text-white">
            Overview
          </a>
          <a href="#features" className="hover:text-white">
            Features
          </a>
          <a href="#how-it-works" className="hover:text-white">
            How It Works
          </a>
          <a href="#ai-capabilities" className="hover:text-white">
            AI Capabilities
          </a>
          {!loading && user ? (
            <Link href="/dashboard" className="font-medium text-[#4FD1FF] hover:text-white">
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="hover:text-white">
                Sign In
              </Link>
              <Link href="/register" className="font-medium text-[#4FD1FF] hover:text-white">
                Get Started
              </Link>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
