"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";

type Category = { id: string; name: string; color: string | null; createdAt: string };

const schema = z.object({
  name: z.string().min(1, "Name is required").max(50),
  color: z
    .string()
    .max(20)
    .regex(/^$|^#[0-9A-Fa-f]{6}$|^[a-zA-Z0-9_-]{1,20}$/, "Use #RRGGBB or a short token")
    .optional()
    .or(z.literal("")),
});
type FormValues = z.infer<typeof schema>;

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Category | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: "", color: "" } });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = form;

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Category[]>("/api/categories");
      setItems(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load categories");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const run = async () => {
      await load();
    };
    void run();
  }, []);

  function startEdit(item: Category) {
    setEditing(item);
    setMessage(null);
    reset({ name: item.name, color: item.color || "" });
  }

  function cancelEdit() {
    setEditing(null);
    reset({ name: "", color: "" });
  }

  async function onSubmit(values: FormValues) {
    setError(null);
    setMessage(null);
    try {
      if (editing) {
        const updated = await apiFetch<Category>(`/api/categories/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(values),
        });
        setItems((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c)).sort((a, b) => a.name.localeCompare(b.name)),
        );
        setMessage("Category updated.");
        cancelEdit();
      } else {
        const created = await apiFetch<Category>("/api/categories", {
          method: "POST",
          body: JSON.stringify(values),
        });
        setItems((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        setMessage("Category created.");
        reset({ name: "", color: "" });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    }
  }

  async function onDelete(item: Category) {
    if (!confirm(`Delete category "${item.name}"? Tasks will remain but become uncategorized.`)) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch<void>(`/api/categories/${item.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((c) => c.id !== item.id));
      if (editing?.id === item.id) cancelEdit();
      setMessage("Category deleted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Categories</h1>
        <p className="text-sm text-[#C5CDE0]">Organize tasks by context. Deleting a category does not delete tasks.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="lifeos-card p-5">
          <h2 className="text-base font-semibold text-white">{editing ? "Edit category" : "Create category"}</h2>
          <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <div>
              <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="name">
                Name
              </label>
              <input id="name" className="lifeos-input mt-1.5" {...register("name")} />
              {errors.name && <p className="mt-1.5 text-sm text-red-400">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#E2E8F5]" htmlFor="color">
                Color (optional)
              </label>
              <input id="color" placeholder="#22C55E or blue" className="lifeos-input mt-1.5" {...register("color")} />
              {errors.color && <p className="mt-1.5 text-sm text-red-400">{errors.color.message}</p>}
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
            <div className="flex gap-2">
              <button disabled={isSubmitting} className="lifeos-btn-primary">
                {isSubmitting ? "Saving..." : editing ? "Update category" : "Create category"}
              </button>
              {editing && (
                <button type="button" onClick={cancelEdit} className="lifeos-btn-secondary">
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="lifeos-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Your categories</h2>
            <button
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 text-sm text-[#4FD1FF] underline hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
          {loading ? (
            <p role="status" aria-live="polite" className="mt-4 text-sm text-[#C5CDE0]">
              Loading categories…
            </p>
          ) : null}
          {!loading && items.length === 0 ? (
            <p className="mt-4 text-sm text-[#8F9BB3]">No categories yet. Create your first one.</p>
          ) : null}
          {!loading && items.length > 0 && (
            <div className="mt-4 divide-y divide-white/10">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-block h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: item.color?.startsWith("#") ? item.color : "#246BFD" }}
                    />
                    <div>
                      <div className="text-sm font-medium text-white">{item.name}</div>
                      <div className="text-xs text-[#8F9BB3]">{item.color || "No color"}</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => startEdit(item)} className="lifeos-btn-secondary px-3 py-1.5 text-xs">
                      Edit
                    </button>
                    <button onClick={() => void onDelete(item)} className="lifeos-btn-danger px-3 py-1.5 text-xs">
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
