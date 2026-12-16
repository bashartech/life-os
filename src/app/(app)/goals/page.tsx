"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, type Goal, type GoalStatus } from "@/lib/api";

const labels: Record<GoalStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  PAUSED: "Paused",
  CANCELLED: "Cancelled",
};

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setGoals(await apiFetch<Goal[]>("/api/goals"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load goals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function createGoal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("title") || "").trim();
    if (!title) {
      setError("A goal title is required.");
      return;
    }
    try {
      await apiFetch<Goal>("/api/goals", {
        method: "POST",
        body: JSON.stringify({
          title,
          description: String(form.get("description") || "").trim() || null,
          category: String(form.get("category") || "").trim() || null,
          targetDate: String(form.get("targetDate") || "") || null,
          status: "NOT_STARTED",
        }),
      });
      formElement.reset();
      setShowForm(false);
      setMessage("Goal created.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create goal");
    }
  }

  async function remove(goal: Goal) {
    if (!confirm(`Delete “${goal.title}” and its milestones and task links?`)) return;
    try {
      await apiFetch<void>(`/api/goals/${goal.id}`, { method: "DELETE" });
      setMessage("Goal deleted.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete goal");
    }
  }

  const active = goals.filter((goal) => goal.status === "NOT_STARTED" || goal.status === "IN_PROGRESS");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Goals</h1>
          <p className="text-sm text-[#C5CDE0]">Turn longer-term plans into milestones and tasks.</p>
        </div>
        <button onClick={() => setShowForm((value) => !value)} className="lifeos-btn-primary">
          {showForm ? "Close form" : "New goal"}
        </button>
      </div>

      {error && (
        <p role="alert" className="lifeos-alert-error px-3 py-2 text-sm">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="lifeos-alert-success px-3 py-2 text-sm">
          {message}
        </p>
      )}

      {showForm && (
        <form onSubmit={createGoal} className="lifeos-card space-y-4 p-5">
          <h2 className="font-semibold text-white">Create a goal</h2>
          <label className="block text-sm text-[#E2E8F5]">
            Title
            <input name="title" maxLength={200} required className="lifeos-input mt-1.5" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[#E2E8F5]">
              Category
              <input name="category" maxLength={100} className="lifeos-input mt-1.5" />
            </label>
            <label className="block text-sm text-[#E2E8F5]">
              Target date
              <input name="targetDate" type="date" className="lifeos-input mt-1.5" />
            </label>
          </div>
          <label className="block text-sm text-[#E2E8F5]">
            Description
            <textarea name="description" maxLength={5000} rows={3} className="lifeos-input mt-1.5" />
          </label>
          <button className="lifeos-btn-primary">Save goal</button>
        </form>
      )}

      <section className="space-y-3">
        <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-[#8F9BB3]">
          {active.length} active · {goals.length - active.length} other
        </h2>
        {loading && (
          <p role="status" aria-live="polite" className="lifeos-card p-5 text-sm text-[#C5CDE0]">
            Loading goals…
          </p>
        )}
        {!loading && goals.length === 0 && (
          <p className="lifeos-card p-6 text-center text-sm text-[#8F9BB3]">
            No goals yet. Create one to start tracking progress.
          </p>
        )}
        {!loading &&
          goals.map((goal) => (
            <article key={goal.id} className="lifeos-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/goals/${goal.id}`} className="font-semibold text-white hover:text-[#4FD1FF] hover:underline">
                    {goal.title}
                  </Link>
                  <p className="mt-1 text-xs text-[#8F9BB3]">
                    {labels[goal.status]}
                    {goal.category ? ` · ${goal.category}` : ""}
                    {goal.targetDate ? ` · Target ${goal.targetDate}` : ""}
                  </p>
                  {goal.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-[#C5CDE0]">{goal.description}</p>
                  )}
                </div>
                <button onClick={() => void remove(goal)} className="lifeos-btn-danger px-3 py-1.5 text-xs">
                  Delete
                </button>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#246BFD] via-[#1E8BFF] to-[#00D5FF]"
                    style={{ width: `${goal.progressPercent}%` }}
                  />
                </div>
                <span className="text-xs tabular-nums text-[#C5CDE0]">{goal.progressPercent}%</span>
              </div>
              <p className="mt-2 text-xs text-[#8F9BB3]">
                {goal.milestones.length} milestones · {goal.linkedTasks.length} linked tasks
              </p>
            </article>
          ))}
      </section>
    </div>
  );
}
