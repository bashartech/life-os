"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { TaskForm } from "@/components/task-form";
import { RecurrenceSettings } from "@/components/recurrence-settings";
import { ReminderSettings } from "@/components/reminder-settings";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/ui/status-badges";
import { apiFetch, type Task, type TaskStatus } from "@/lib/api";

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTask(await apiFetch<Task>(`/api/tasks/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load task");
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

  async function changeStatus(status: TaskStatus) {
    if (!task) return;
    setError(null);
    setMessage(null);
    try {
      setTask(await apiFetch<Task>(`/api/tasks/${task.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }));
      setMessage("Task status updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update status");
    }
  }

  async function remove() {
    if (
      !task ||
      !confirm(
        task.recurrenceOccurrenceAt
          ? `Skip this occurrence of “${task.title}”? The series will continue.`
          : `Delete “${task.title}”?`,
      )
    ) {
      return;
    }
    try {
      await apiFetch<void>(`/api/tasks/${task.id}`, { method: "DELETE" });
      router.push("/tasks");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete task");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/tasks" className="text-sm text-[#4FD1FF] underline hover:text-white">
        ← Back to tasks
      </Link>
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
      {loading && (
        <p role="status" aria-live="polite" className="py-8 text-sm text-[#C5CDE0]">
          Loading task…
        </p>
      )}
      {!loading && task && (
        <>
          <section className="lifeos-card p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <TaskStatusBadge status={task.status} />
                  <TaskPriorityBadge priority={task.priority} />
                </div>
                <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white">{task.title}</h1>
              </div>
              <div className="flex flex-wrap gap-2">
                {task.status === "COMPLETED" || task.status === "CANCELLED" ? (
                  <button onClick={() => void changeStatus("PENDING")} className="lifeos-btn-secondary px-3 py-2">
                    Reopen
                  </button>
                ) : (
                  <>
                    <button onClick={() => void changeStatus("COMPLETED")} className="lifeos-btn-success px-3 py-2 text-sm">
                      Complete
                    </button>
                    <button onClick={() => void changeStatus("CANCELLED")} className="lifeos-btn-secondary px-3 py-2">
                      Cancel
                    </button>
                  </>
                )}
                <button onClick={() => void remove()} className="lifeos-btn-danger px-3 py-2 text-sm">
                  {task.recurrenceOccurrenceAt ? "Skip occurrence" : "Delete"}
                </button>
              </div>
            </div>

            <dl className="grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[#8F9BB3]">Priority</dt>
                <dd className="mt-0.5 font-medium text-white">{task.priority}</dd>
              </div>
              <div>
                <dt className="text-[#8F9BB3]">Due</dt>
                <dd className="mt-0.5 font-medium text-white">
                  {task.dueAt ? new Date(task.dueAt).toLocaleString() : "No due date"}
                </dd>
              </div>
              <div>
                <dt className="text-[#8F9BB3]">Category</dt>
                <dd className="mt-0.5 font-medium text-white">{task.categoryName || "Uncategorized"}</dd>
              </div>
              <div>
                <dt className="text-[#8F9BB3]">Estimated time</dt>
                <dd className="mt-0.5 font-medium text-white">
                  {task.estimatedMinutes ? `${task.estimatedMinutes} minutes` : "Not set"}
                </dd>
              </div>
              <div>
                <dt className="text-[#8F9BB3]">Completed</dt>
                <dd className="mt-0.5 font-medium text-white">
                  {task.completedAt ? new Date(task.completedAt).toLocaleString() : "Not completed"}
                </dd>
              </div>
            </dl>

            {task.description && (
              <p className="mt-5 whitespace-pre-wrap border-t border-white/10 pt-4 text-sm leading-6 text-[#C5CDE0]">
                {task.description}
              </p>
            )}
          </section>

          <section className="lifeos-card p-5 sm:p-6">
            <h2 className="mb-4 font-semibold text-white">Edit task</h2>
            <TaskForm
              task={task}
              onSaved={(updated) => {
                setTask(updated);
                setMessage("Task saved.");
              }}
            />
          </section>

          <ReminderSettings key={`${task.id}:${task.dueAt || "no-due"}`} taskId={task.id} />
          {task.dueAt && <RecurrenceSettings resource="tasks" resourceId={task.id} onChanged={() => void load()} />}
        </>
      )}
    </div>
  );
}
