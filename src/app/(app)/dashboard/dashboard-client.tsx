"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { apiFetch, type DashboardData, type TaskStatus } from "@/lib/api";

const statusLabels: Record<TaskStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function dateLabel(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(
    new Date(value),
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timezone = user?.timezone || "UTC";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiFetch<DashboardData>("/api/dashboard"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your dashboard");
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

  const today = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: timezone }).format(new Date());
  const cards = data
    ? [
        { label: "Total tasks", value: data.taskTotals, accent: "text-white" },
        { label: "Completed", value: data.completedTasks, accent: "text-emerald-300" },
        { label: "Open tasks", value: data.pendingTasks, accent: "text-[#4FD1FF]" },
        { label: "Overdue", value: data.overdueTasks, accent: data.overdueTasks ? "text-rose-300" : "text-white" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#4FD1FF]">{today}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">Dashboard</h1>
          <p className="text-sm text-[#C5CDE0]">A clear view of what needs your attention.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/tasks" className="lifeos-btn-primary">
            View tasks
          </Link>
          <button onClick={() => void load()} className="lifeos-btn-secondary">
            <RefreshCw className="h-4 w-4 text-[#8F9BB3]" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="lifeos-alert-error px-3 py-2 text-sm">
          {error}
        </p>
      )}
      {loading && (
        <p role="status" aria-live="polite" className="lifeos-card p-5 text-sm text-[#C5CDE0]">
          Loading your dashboard…
        </p>
      )}
      {!loading && data && (
        <>
          <section aria-label="Task overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => (
              <article key={card.label} className="lifeos-glass rounded-2xl p-5">
                <p className="text-sm text-[#8F9BB3]">{card.label}</p>
                <p className={`mt-2 text-3xl font-semibold tabular-nums ${card.accent}`}>{card.value}</p>
              </article>
            ))}
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
            <section className="lifeos-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-white">Due today</h2>
                  <p className="text-xs text-[#8F9BB3]">Shown in {timezone}</p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium tabular-nums text-[#C5CDE0]">
                  {data.dueTodayCount}
                </span>
              </div>
              {data.dueToday.length === 0 ? (
                <p className="mt-5 rounded-xl border border-white/5 bg-[#090C12] p-4 text-sm text-[#8F9BB3]">
                  Nothing due today. You’re all caught up.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-white/10">
                  {data.dueToday.map((task) => (
                    <li key={task.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link
                          href={`/tasks/${task.id}`}
                          className={`text-sm font-medium text-white hover:text-[#4FD1FF] hover:underline ${
                            task.status === "COMPLETED" ? "text-[#8F9BB3] line-through" : ""
                          }`}
                        >
                          {task.title}
                        </Link>
                        <p className="mt-1 text-xs text-[#8F9BB3]">
                          {statusLabels[task.status]} · {task.priority}
                          {task.categoryName ? ` · ${task.categoryName}` : ""}
                        </p>
                      </div>
                      <time className="shrink-0 text-xs text-[#8F9BB3]">
                        {task.dueAt ? dateLabel(task.dueAt, timezone) : ""}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="lifeos-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-white">Goal progress</h2>
                <span className="text-xs text-[#8F9BB3]">{data.goalProgressSummary.activeGoals} active</span>
              </div>
              {data.activeGoals.length === 0 ? (
                <p className="mt-5 rounded-xl border border-white/5 bg-[#090C12] p-4 text-sm text-[#8F9BB3]">
                  <Link className="text-[#4FD1FF] underline" href="/goals">
                    Create a goal
                  </Link>{" "}
                  to track longer-term progress.
                </p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {data.activeGoals.map((goal) => (
                    <li key={goal.id}>
                      <div className="flex justify-between gap-3 text-sm">
                        <Link href={`/goals/${goal.id}`} className="font-medium text-white hover:text-[#4FD1FF] hover:underline">
                          {goal.title}
                        </Link>
                        <span className="tabular-nums text-[#C5CDE0]">{goal.progressPercent}%</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#246BFD] via-[#1E8BFF] to-[#00D5FF]"
                          style={{ width: `${Math.max(0, Math.min(100, goal.progressPercent))}%` }}
                        />
                      </div>
                      {goal.targetDate && <p className="mt-1 text-xs text-[#8F9BB3]">Target {goal.targetDate}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="lifeos-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-white">Upcoming appointments</h2>
                <span className="text-xs text-[#8F9BB3]">{data.upcomingAppointments.length}</span>
              </div>
              {data.upcomingAppointments.length === 0 ? (
                <p className="mt-5 rounded-xl border border-white/5 bg-[#090C12] p-4 text-sm text-[#8F9BB3]">
                  <Link href="/appointments" className="text-[#4FD1FF] underline">
                    Add an appointment
                  </Link>{" "}
                  to see it here.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-white/10">
                  {data.upcomingAppointments.map((item) => (
                    <li key={item.id} className="py-3">
                      <p className="text-sm font-medium text-white">{item.title}</p>
                      <p className="mt-1 text-xs text-[#8F9BB3]">
                        {dateLabel(item.startAt, timezone)}
                        {item.location ? ` · ${item.location}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="lifeos-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-white">Upcoming reminders</h2>
                <span className="text-xs text-[#8F9BB3]">{data.upcomingReminders.length}</span>
              </div>
              {data.upcomingReminders.length === 0 ? (
                <p className="mt-5 rounded-xl border border-white/5 bg-[#090C12] p-4 text-sm text-[#8F9BB3]">
                  Upcoming reminders will appear here.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-white/10">
                  {data.upcomingReminders.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3 py-3">
                      <span className="text-sm text-[#E2E8F5]">{item.title}</span>
                      <time className="shrink-0 text-xs text-[#8F9BB3]">{dateLabel(item.scheduledAt, timezone)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="lifeos-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-white">Recent task activity</h2>
                <p className="text-xs text-[#8F9BB3]">Latest updates to your tasks</p>
              </div>
              <Link href="/tasks" className="text-sm text-[#4FD1FF] underline">
                All tasks
              </Link>
            </div>
            {data.recentActivities.length === 0 ? (
              <p className="mt-5 rounded-xl border border-white/5 bg-[#090C12] p-4 text-sm text-[#8F9BB3]">
                Your recent task activity will appear here.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-white/10">
                {data.recentActivities.map((activity) => (
                  <li key={activity.taskId} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <Link
                        href={`/tasks/${activity.taskId}`}
                        className="text-sm font-medium text-white hover:text-[#4FD1FF] hover:underline"
                      >
                        {activity.title}
                      </Link>
                      <p className="mt-1 text-xs text-[#8F9BB3]">{statusLabels[activity.status]}</p>
                    </div>
                    <time className="shrink-0 text-xs text-[#8F9BB3]">{dateLabel(activity.updatedAt, timezone)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
