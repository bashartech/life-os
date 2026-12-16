"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiFetch, type Goal, type GoalStatus, type MilestoneStatus, type Task, type TaskPage } from "@/lib/api";

const goalStatuses: GoalStatus[] = ["NOT_STARTED", "IN_PROGRESS", "PAUSED", "COMPLETED", "CANCELLED"];
const milestoneStatuses: MilestoneStatus[] = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"];
const goalLabels: Record<GoalStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  PAUSED: "Paused",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
const milestoneLabels: Record<MilestoneStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};

export default function GoalDetail({ id }: { id: string }) {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, taskPage] = await Promise.all([
        apiFetch<Goal>(`/api/goals/${id}`),
        apiFetch<TaskPage>("/api/tasks?size=100&sort=title"),
      ]);
      setGoal(data);
      setTasks(taskPage.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this goal");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function updateGoal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!goal) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("title") || "").trim();
    if (!title) {
      setError("A goal title is required.");
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const updated = await apiFetch<Goal>(`/api/goals/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          title,
          description: String(form.get("description") || "").trim() || null,
          category: String(form.get("category") || "").trim() || null,
          targetDate: String(form.get("targetDate") || "") || null,
          status: String(form.get("status")),
        }),
      });
      setGoal(updated);
      setMessage("Goal updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update goal");
    }
  }

  async function addMilestone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/goals/${id}/milestones`, {
        method: "POST",
        body: JSON.stringify({
          title: String(form.get("title") || "").trim(),
          description: String(form.get("description") || "").trim() || null,
          dueDate: String(form.get("dueDate") || "") || null,
        }),
      });
      formElement.reset();
      setMessage("Milestone added.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add milestone");
    }
  }

  async function changeMilestone(milestoneId: string, status: MilestoneStatus) {
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/goals/${id}/milestones/${milestoneId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setMessage("Milestone updated.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update milestone");
    }
  }

  async function renameMilestone(milestoneId: string, currentTitle: string) {
    const title = prompt("Milestone title", currentTitle)?.trim();
    if (!title || title === currentTitle) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/goals/${id}/milestones/${milestoneId}`, {
        method: "PATCH",
        body: JSON.stringify({ title }),
      });
      setMessage("Milestone updated.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update milestone");
    }
  }

  async function linkTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const taskId = String(form.get("taskId") || "");
    if (!taskId) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/goals/${id}/tasks`, { method: "POST", body: JSON.stringify({ taskId }) });
      setMessage("Task linked.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not link task");
    }
  }

  async function unlinkTask(taskId: string) {
    setError(null);
    setMessage(null);
    try {
      await apiFetch<void>(`/api/goals/${id}/tasks/${taskId}`, { method: "DELETE" });
      setMessage("Task unlinked.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not unlink task");
    }
  }

  if (loading && !goal) {
    return (
      <p role="status" aria-live="polite" className="lifeos-card p-5 text-sm text-[#C5CDE0]">
        Loading goal…
      </p>
    );
  }
  if (error && !goal) {
    return (
      <div className="space-y-4">
        <p role="alert" className="lifeos-alert-error p-3 text-sm">
          {error}
        </p>
        <Link href="/goals" className="text-sm text-[#4FD1FF] underline">
          Back to goals
        </Link>
      </div>
    );
  }
  if (!goal) return null;

  const unlinked = tasks.filter((task) => !goal.linkedTasks.some((linked) => linked.id === task.id));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/goals" className="text-sm text-[#4FD1FF] underline hover:text-white">
          ← All goals
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">{goal.title}</h1>
            <p className="text-sm text-[#C5CDE0]">
              {goalLabels[goal.status]} · {goal.progressPercent}% complete
            </p>
          </div>
          <button onClick={() => void load()} className="lifeos-btn-secondary px-3 py-2">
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
      {message && (
        <p role="status" className="lifeos-alert-success px-3 py-2 text-sm">
          {message}
        </p>
      )}

      <form onSubmit={updateGoal} className="lifeos-card space-y-4 p-5">
        <h2 className="font-semibold text-white">Goal details</h2>
        <label className="block text-sm text-[#E2E8F5]">
          Title
          <input name="title" required maxLength={200} defaultValue={goal.title} className="lifeos-input mt-1.5" />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm text-[#E2E8F5]">
            Category
            <input name="category" maxLength={100} defaultValue={goal.category || ""} className="lifeos-input mt-1.5" />
          </label>
          <label className="block text-sm text-[#E2E8F5]">
            Target date
            <input name="targetDate" type="date" defaultValue={goal.targetDate || ""} className="lifeos-input mt-1.5" />
          </label>
          <label className="block text-sm text-[#E2E8F5]">
            Status
            <select name="status" defaultValue={goal.status} className="lifeos-input mt-1.5">
              {goalStatuses.map((status) => (
                <option key={status} value={status}>
                  {goalLabels[status]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm text-[#E2E8F5]">
          Description
          <textarea
            name="description"
            maxLength={5000}
            rows={3}
            defaultValue={goal.description || ""}
            className="lifeos-input mt-1.5"
          />
        </label>
        <button className="lifeos-btn-primary">Save changes</button>
      </form>

      <section className="lifeos-card space-y-4 p-5">
        <div>
          <h2 className="font-semibold text-white">Milestones</h2>
          <p className="text-xs text-[#8F9BB3]">
            Progress uses linked tasks when present; otherwise it uses completed milestones.
          </p>
        </div>
        {goal.milestones.length === 0 && <p className="text-sm text-[#8F9BB3]">No milestones yet.</p>}
        <ul className="divide-y divide-white/10">
          {goal.milestones.map((milestone) => (
            <li key={milestone.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium text-white">{milestone.title}</p>
                <p className="text-xs text-[#8F9BB3]">
                  {milestone.status === "COMPLETED" && milestone.completedAt
                    ? "Completed"
                    : milestoneLabels[milestone.status]}
                  {milestone.dueDate ? ` · Due ${milestone.dueDate}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void renameMilestone(milestone.id, milestone.title)}
                  className="text-xs text-[#4FD1FF] underline"
                >
                  Rename
                </button>
                <select
                  aria-label={`Status for ${milestone.title}`}
                  value={milestone.status}
                  onChange={(event) => void changeMilestone(milestone.id, event.target.value as MilestoneStatus)}
                  className="lifeos-input w-auto px-2.5 py-1.5 text-xs"
                >
                  {milestoneStatuses.map((status) => (
                    <option key={status} value={status}>
                      {milestoneLabels[status]}
                    </option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={addMilestone} className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
          <label className="text-sm text-[#E2E8F5]">
            New milestone
            <input name="title" required maxLength={200} placeholder="Milestone title" className="lifeos-input mt-1.5" />
          </label>
          <label className="text-sm text-[#E2E8F5]">
            Due date
            <input name="dueDate" type="date" className="lifeos-input mt-1.5" />
          </label>
          <label className="text-sm text-[#E2E8F5] sm:col-span-2">
            Description
            <textarea name="description" maxLength={5000} rows={2} className="lifeos-input mt-1.5" />
          </label>
          <button className="lifeos-btn-secondary justify-self-start px-3 py-2">Add milestone</button>
        </form>
      </section>

      <section className="lifeos-card space-y-4 p-5">
        <div>
          <h2 className="font-semibold text-white">Linked tasks</h2>
          <p className="text-xs text-[#8F9BB3]">Task completion updates this goal’s progress automatically.</p>
        </div>
        {goal.linkedTasks.length === 0 && <p className="text-sm text-[#8F9BB3]">No tasks linked.</p>}
        <ul className="divide-y divide-white/10">
          {goal.linkedTasks.map((task) => (
            <li key={task.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <Link href={`/tasks/${task.id}`} className="text-sm font-medium text-white underline hover:text-[#4FD1FF]">
                  {task.title}
                </Link>
                <span className="ml-2 text-xs text-[#8F9BB3]">{task.status.replace("_", " ").toLowerCase()}</span>
              </div>
              <button onClick={() => void unlinkTask(task.id)} className="text-xs text-red-400 underline">
                Unlink
              </button>
            </li>
          ))}
        </ul>
        {unlinked.length > 0 && (
          <form onSubmit={linkTask} className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
            <label className="sr-only" htmlFor="link-goal-task">
              Task to link
            </label>
            <select id="link-goal-task" name="taskId" required defaultValue="" className="lifeos-input min-w-0 flex-1">
              <option value="" disabled>
                Select a task
              </option>
              {unlinked.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </select>
            <button className="lifeos-btn-primary px-3 py-2">Link task</button>
          </form>
        )}
      </section>
    </div>
  );
}
