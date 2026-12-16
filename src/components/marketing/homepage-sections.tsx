"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Compass,
  Layers,
  ListTodo,
  Sparkles,
  Target,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";

const capabilities = [
  {
    icon: ListTodo,
    tag: "Tasks & Recurrence",
    title: "Daily execution with real context",
    description:
      "Organize tasks by priority, category, estimated minutes, due date, reminders, and independent recurring series.",
  },
  {
    icon: Target,
    tag: "Goals & Milestones",
    title: "Progress anchored to real work",
    description:
      "Break longer-term ambitions into milestones and linked tasks so completion rolls up automatically.",
  },
  {
    icon: Compass,
    tag: "Roadmap Planner",
    title: "Editable AI roadmap drafts",
    description:
      "Describe an objective, target date, and weekly hours to generate an editable draft before saving a goal.",
  },
  {
    icon: Calendar,
    tag: "Calendar & Appointments",
    title: "Timezone-aware schedule views",
    description:
      "Switch between day, week, and month views or track upcoming appointments with custom reminder offsets.",
  },
];

const steps = [
  {
    step: "01",
    title: "Capture",
    summary: "Bring your commitments into one place.",
    detail:
      "Add tasks, appointments, categories, and repeating schedules with clear priorities and timezone-accurate deadlines.",
  },
  {
    step: "02",
    title: "Plan",
    summary: "Connect daily work to longer-term direction.",
    detail:
      "Structure goals with milestones, link supporting tasks, or generate an editable roadmap draft when starting a new objective.",
  },
  {
    step: "03",
    title: "Review and Act",
    summary: "Keep human judgment in the loop.",
    detail:
      "When the AI assistant suggests creating, updating, completing, or deleting a task, you review the exact proposal and approve or dismiss it.",
  },
];

export function HomepageSections() {
  const { user, loading } = useAuth();
  const [sampleDecision, setSampleDecision] = useState<"PENDING" | "APPROVED" | "DISMISSED">("PENDING");

  return (
    <div className="relative z-10 bg-[#050608]">
      {/* Features Section */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#4FD1FF]">Core architecture</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Built around how real life actually connects
          </h2>
          <p className="mt-4 text-base leading-7 text-[#C5CDE0]">
            Every module in LifeOS shares one model of your priorities, deadlines, and long-term goals—without clutter or
            unconnected silos.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="lifeos-glass group rounded-2xl p-6 transition-colors hover:border-[#246BFD]/45"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#4FD1FF]/30 bg-[#246BFD]/15 text-[#4FD1FF]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#8F9BB3]">{item.tag}</p>
                <h3 className="mt-2 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#C5CDE0]">{item.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-y border-white/10 bg-[#0B0D12]/80 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#4FD1FF]">How it works</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Capture. Plan. Review and Act.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-[#8F9BB3]">
              A calm rhythm that turns abstract goals into concrete steps while keeping every workspace change explicit.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {steps.map((item) => (
              <article key={item.step} className="lifeos-glass rounded-2xl p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold tracking-[0.2em] text-[#4FD1FF]">
                    STEP {item.step}
                  </span>
                  <Layers className="h-4 w-4 text-[#8A5CFF]" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-xl font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-sm font-medium text-[#E2E8F5]">{item.summary}</p>
                <p className="mt-3 text-sm leading-6 text-[#C5CDE0]">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* AI Capabilities Showcase */}
      <section id="ai-capabilities" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#4FD1FF]">AI Capabilities</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Assistance that proposes, never assumes
            </h2>
            <p className="mt-4 text-base leading-7 text-[#C5CDE0]">
              The LifeOS assistant reads your real tasks, goals, and calendar context to help you plan your week or
              structure a roadmap. Whenever a conversation calls for creating, updating, completing, or deleting a task,
              LifeOS prepares an explicit proposal for you to approve first.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-[#C5CDE0]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4FD1FF]" aria-hidden="true" />
                <span>Explicit proposals for creating, updating, completing, or removing tasks</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4FD1FF]" aria-hidden="true" />
                <span>Editable roadmap drafts with milestones, dependencies, and weekly hour estimates</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4FD1FF]" aria-hidden="true" />
                <span>No unattended background edits—your workspace stays under your control</span>
              </li>
            </ul>
          </div>

          <div
            aria-label="Illustrative assistant example"
            className="lifeos-card-elevated overflow-hidden shadow-[0_24px_80px_-32px_rgba(36,107,253,0.45)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0B0D12] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#4FD1FF]" aria-hidden="true" />
                <span className="text-sm font-medium text-white">LifeOS Assistant</span>
              </div>
              <span className="rounded-full border border-[#4FD1FF]/30 bg-[#246BFD]/15 px-2.5 py-0.5 font-mono text-[11px] text-[#BAE6FD]">
                Illustrative example
              </span>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="ml-auto max-w-[85%] rounded-2xl bg-[#246BFD] px-4 py-3 text-sm leading-6 text-white">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-white/80">You</p>
                Plan a focused task for my System Design Interview goal this Thursday evening.
              </div>

              <div className="mr-auto max-w-[92%] rounded-2xl border border-white/10 bg-[#090C12] px-4 py-3.5 text-sm leading-6 text-[#E5EAF5]">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#4FD1FF]">
                  Assistant · Proposal
                </p>
                <p>
                  Proposal: Create task “Review distributed caching patterns” with high priority, due Thu at 8:00 PM, 60
                  minutes estimated. Approving will add it to your task list.
                </p>

                <div className="mt-3 border-t border-white/10 pt-3 text-xs">
                  {sampleDecision === "PENDING" ? (
                    <>
                      <p className="mb-2.5 text-[#8F9BB3]">
                        Illustrative example: Approving creates this task in your task list after confirmation.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSampleDecision("APPROVED")}
                          className="lifeos-btn-success min-h-9 px-3 py-1.5 text-xs"
                        >
                          Approve &amp; create task
                        </button>
                        <button
                          type="button"
                          onClick={() => setSampleDecision("DISMISSED")}
                          className="lifeos-btn-secondary min-h-9 px-3 py-1.5 text-xs"
                        >
                          Dismiss
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-[#BAE6FD]">
                        {sampleDecision === "APPROVED"
                          ? "Sample preview: Approved · task would be created in your workspace"
                          : "Sample preview: Dismissed · no task changes made"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSampleDecision("PENDING")}
                        className="text-xs text-[#8F9BB3] underline hover:text-white"
                      >
                        Reset preview
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="relative overflow-hidden border-t border-white/10 py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(36,107,253,0.22)_0%,rgba(107,77,255,0.1)_42%,transparent_72%)] blur-2xl"
        />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full border border-[#4FD1FF]/40 bg-[#246BFD]/15 shadow-[0_0_40px_rgba(36,107,253,0.45)]">
            <span className="h-3.5 w-3.5 rounded-full bg-[#4FD1FF] shadow-[0_0_16px_#00D5FF]" />
          </div>
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#4FD1FF]">Unified Operating System</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Start Operating Your Life Differently.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[#C5CDE0]">
            Organize your tasks, goals, milestones, appointments, and assistant proposals in one focused workspace.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {!loading && user ? (
              <Link href="/dashboard" className="lifeos-btn-primary px-6 py-3 text-base">
                Open Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link href="/register" className="lifeos-btn-primary px-6 py-3 text-base">
                  Start Free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/login" className="lifeos-btn-secondary px-6 py-3 text-base">
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
