"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiFetch, type Category, type Task, type TaskInput } from "@/lib/api";

const schema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Use 200 characters or fewer"),
  description: z.string().max(5000, "Use 5000 characters or fewer"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  dueAt: z.string(),
  estimatedMinutes: z
    .string()
    .refine((value) => value === "" || (/^\d+$/.test(value) && Number(value) > 0), "Enter a positive number of minutes"),
  categoryId: z.string(),
});
type FormValues = z.infer<typeof schema>;

function toLocalInput(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function TaskForm({ task, onSaved, onCancel }: { task?: Task; onSaved: (task: Task) => void; onCancel?: () => void }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults(task) });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = form;

  useEffect(() => {
    let active = true;
    apiFetch<Category[]>("/api/categories")
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch((e: unknown) => {
        if (active) setCategoryError(e instanceof Error ? e.message : "Could not load categories");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    reset(defaults(task));
  }, [task, reset]);

  async function submit(values: FormValues) {
    setSaveError(null);
    const body: TaskInput = {
      title: values.title,
      description: values.description.trim() || null,
      priority: values.priority,
      status: values.status,
      dueAt: values.dueAt ? new Date(values.dueAt).toISOString() : null,
      estimatedMinutes: values.estimatedMinutes ? Number(values.estimatedMinutes) : null,
      categoryId: values.categoryId || null,
    };
    try {
      const saved = task
        ? await apiFetch<Task>(`/api/tasks/${task.id}`, { method: "PUT", body: JSON.stringify(body) })
        : await apiFetch<Task>("/api/tasks", { method: "POST", body: JSON.stringify(body) });
      onSaved(saved);
      if (!task) reset(defaults());
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save task");
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <div>
        <label htmlFor="task-title" className="block text-sm font-medium text-[#E2E8F5]">
          Title
        </label>
        <input
          id="task-title"
          maxLength={200}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "task-title-error" : undefined}
          className="lifeos-input mt-1.5"
          {...register("title")}
        />
        {errors.title && (
          <p id="task-title-error" className="mt-1.5 text-sm text-red-400">
            {errors.title.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="task-description" className="block text-sm font-medium text-[#E2E8F5]">
          Description
        </label>
        <textarea
          id="task-description"
          rows={3}
          maxLength={5000}
          className="lifeos-input mt-1.5"
          {...register("description")}
        />
        {errors.description && <p className="mt-1.5 text-sm text-red-400">{errors.description.message}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="task-priority" className="block text-sm font-medium text-[#E2E8F5]">
            Priority
          </label>
          <select id="task-priority" className="lifeos-input mt-1.5" {...register("priority")}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </div>

        <div>
          <label htmlFor="task-status" className="block text-sm font-medium text-[#E2E8F5]">
            Status
          </label>
          <select id="task-status" className="lifeos-input mt-1.5" {...register("status")}>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div>
          <label htmlFor="task-due" className="block text-sm font-medium text-[#E2E8F5]">
            Due date
          </label>
          <input id="task-due" type="datetime-local" className="lifeos-input mt-1.5" {...register("dueAt")} />
        </div>

        <div>
          <label htmlFor="task-minutes" className="block text-sm font-medium text-[#E2E8F5]">
            Estimated minutes
          </label>
          <input
            id="task-minutes"
            type="number"
            min="1"
            aria-invalid={errors.estimatedMinutes ? true : undefined}
            aria-describedby={errors.estimatedMinutes ? "task-minutes-error" : undefined}
            className="lifeos-input mt-1.5"
            {...register("estimatedMinutes")}
          />
          {errors.estimatedMinutes && (
            <p id="task-minutes-error" className="mt-1.5 text-sm text-red-400">
              {errors.estimatedMinutes.message}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="task-category" className="block text-sm font-medium text-[#E2E8F5]">
            Category
          </label>
          <select id="task-category" className="lifeos-input mt-1.5" {...register("categoryId")}>
            <option value="">No category</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          {categoryError && <p className="mt-1.5 text-sm text-amber-300">Categories unavailable: {categoryError}</p>}
        </div>
      </div>

      {saveError && (
        <p role="alert" className="lifeos-alert-error px-3 py-2 text-sm">
          {saveError}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button disabled={isSubmitting} className="lifeos-btn-primary">
          {isSubmitting ? "Saving..." : task ? "Save changes" : "Create task"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="lifeos-btn-secondary">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function defaults(task?: Task): FormValues {
  return {
    title: task?.title ?? "",
    description: task?.description ?? "",
    priority: task?.priority ?? "MEDIUM",
    status: task?.status ?? "PENDING",
    dueAt: toLocalInput(task?.dueAt),
    estimatedMinutes: task?.estimatedMinutes?.toString() ?? "",
    categoryId: task?.categoryId ?? "",
  };
}
