"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { TaskForm } from "@/components/task-form";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/ui/status-badges";
import { apiFetch, type Category, type Task, type TaskPage, type TaskPriority, type TaskStatus } from "@/lib/api";

const statuses: Record<TaskStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
const priorities: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [due, setDue] = useState("");
  const [sort, setSort] = useState("dueAt");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const query = new URLSearchParams();
    if (search.trim()) query.set("search", search.trim());
    if (status) query.set("status", status);
    if (priority) query.set("priority", priority);
    if (categoryId) query.set("categoryId", categoryId);
    if (due) query.set("due", due);
    query.set("sort", sort);
    query.set("page", String(page));
    query.set("size", "50");
    try {
      const result = await apiFetch<TaskPage>(`/api/tasks?${query}`);
      setTasks(result.items);
      setTotalPages(result.totalPages);
      setTotalItems(result.totalItems);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load tasks");
    } finally {
      setLoading(false);
    }
  }, [search, status, priority, categoryId, due, sort, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    apiFetch<Category[]>("/api/categories")
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  async function changeStatus(task: Task, nextStatus: TaskStatus) {
    setError(null);
    setMessage(null);
    try {
      const updated = await apiFetch<Task>(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setTasks((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      setMessage(`Task marked ${statuses[nextStatus].toLowerCase()}.`);
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update task status");
    }
  }

  async function remove(task: Task) {
    if (
      !confirm(
        task.recurrenceOccurrenceAt
          ? `Skip this occurrence of “${task.title}”? The series will continue.`
          : `Delete “${task.title}”?`,
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await apiFetch<void>(`/api/tasks/${task.id}`, { method: "DELETE" });
      setTasks((items) => items.filter((item) => item.id !== task.id));
      setMessage("Task deleted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete task");
    }
  }

  function saved(task: Task) {
    setShowForm(false);
    setMessage("Task created.");
    setTasks((items) => [task, ...items.filter((item) => item.id !== task.id)]);
    void load();
  }

  function clearFilters() {
    setSearch("");
    setStatus("");
    setPriority("");
    setCategoryId("");
    setDue("");
    setSort("dueAt");
    setPage(0);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Tasks</h1>
          <p className="text-sm text-[#C5CDE0]">Keep everyday responsibilities moving.</p>
        </div>
        <button onClick={() => setShowForm((value) => !value)} className="lifeos-btn-primary">
          {showForm ? "Close form" : "New task"}
        </button>
      </div>

      {showForm && (
        <section className="lifeos-card p-5">
          <h2 className="mb-4 text-base font-semibold text-white">Create task</h2>
          <TaskForm onSaved={saved} />
        </section>
      )}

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

      <section className="lifeos-card p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <div className="xl:col-span-2">
            <label htmlFor="task-search" className="sr-only">
              Search tasks
            </label>
            <input
              id="task-search"
              value={search}
              onChange={(e) => {
                setPage(0);
                setSearch(e.target.value);
              }}
              placeholder="Search tasks"
              className="lifeos-input"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setPage(0);
              setStatus(e.target.value);
            }}
            className="lifeos-input"
          >
            <option value="">All statuses</option>
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by priority"
            value={priority}
            onChange={(e) => {
              setPage(0);
              setPriority(e.target.value);
            }}
            className="lifeos-input"
          >
            <option value="">All priorities</option>
            {Object.entries(priorities).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by category"
            value={categoryId}
            onChange={(e) => {
              setPage(0);
              setCategoryId(e.target.value);
            }}
            className="lifeos-input"
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by due date"
            value={due}
            onChange={(e) => {
              setPage(0);
              setDue(e.target.value);
            }}
            className="lifeos-input"
          >
            <option value="">Any due date</option>
            <option value="overdue">Overdue</option>
            <option value="today">Due today</option>
            <option value="upcoming">Upcoming</option>
            <option value="no_due">No due date</option>
          </select>
          <select
            aria-label="Sort tasks"
            value={sort}
            onChange={(e) => {
              setPage(0);
              setSort(e.target.value);
            }}
            className="lifeos-input"
          >
            <option value="dueAt">Due date</option>
            <option value="priority">Priority</option>
            <option value="title">Title</option>
            <option value="createdAt">Created</option>
          </select>
          <button onClick={clearFilters} className="text-left text-sm text-[#4FD1FF] underline hover:text-white">
            Clear filters
          </button>
        </div>
      </section>

      <section className="lifeos-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-white">Your tasks</h2>
          <button
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 text-sm text-[#4FD1FF] underline hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {loading && (
          <p role="status" aria-live="polite" className="py-6 text-sm text-[#C5CDE0]">
            Loading tasks…
          </p>
        )}
        {!loading && tasks.length === 0 && (
          <p className="py-8 text-center text-sm text-[#8F9BB3]">
            No tasks match these filters. Create a task or change your filters.
          </p>
        )}
        {!loading && tasks.length > 0 && (
          <div className="divide-y divide-white/10">
            {tasks.map((task) => (
              <article key={task.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/tasks/${task.id}`}
                      className={`font-medium text-white hover:text-[#4FD1FF] hover:underline ${
                        task.status === "COMPLETED" ? "text-[#8F9BB3] line-through" : ""
                      }`}
                    >
                      {task.title}
                    </Link>
                    <TaskStatusBadge status={task.status} />
                    <TaskPriorityBadge priority={task.priority} />
                  </div>
                  <p className="mt-1.5 text-xs text-[#8F9BB3]">
                    {task.recurrenceOccurrenceAt ? "Recurring occurrence" : "Task"}
                    {task.categoryName ? ` · ${task.categoryName}` : ""}
                    {task.dueAt ? ` · Due ${new Date(task.dueAt).toLocaleString()}` : " · No due date"}
                  </p>
                  {task.description && <p className="mt-1.5 line-clamp-1 text-sm text-[#C5CDE0]">{task.description}</p>}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  {task.status !== "COMPLETED" && task.status !== "CANCELLED" && (
                    <button
                      onClick={() => void changeStatus(task, "COMPLETED")}
                      className="lifeos-btn-success px-3 py-1.5 text-xs"
                    >
                      Complete
                    </button>
                  )}
                  {(task.status === "COMPLETED" || task.status === "CANCELLED") && (
                    <button
                      onClick={() => void changeStatus(task, "PENDING")}
                      className="lifeos-btn-secondary px-3 py-1.5 text-xs"
                    >
                      Reopen
                    </button>
                  )}
                  {task.status !== "CANCELLED" && task.status !== "COMPLETED" && (
                    <button
                      onClick={() => void changeStatus(task, "CANCELLED")}
                      className="lifeos-btn-secondary px-3 py-1.5 text-xs"
                    >
                      Cancel
                    </button>
                  )}
                  <button onClick={() => void remove(task)} className="lifeos-btn-danger px-3 py-1.5 text-xs">
                    {task.recurrenceOccurrenceAt ? "Skip occurrence" : "Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-sm">
            <span className="text-[#8F9BB3]">
              {totalItems} tasks · Page {page + 1} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
                className="lifeos-btn-secondary px-3 py-1.5 text-xs"
              >
                Previous
              </button>
              <button
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="lifeos-btn-secondary px-3 py-1.5 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
