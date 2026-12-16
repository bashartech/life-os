"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, type Reminder, type ReminderType } from "@/lib/api";
import { dateTimeInTimezoneToISO } from "@/lib/timezone";
import { useAuth } from "@/components/auth-context";

export function ReminderSettings({ taskId, eventId }: { taskId?: string; eventId?: string }) {
  const { user } = useAuth();
  const [items, setItems] = useState<Reminder[]>([]);
  const [type, setType] = useState<ReminderType>(taskId ? "TASK_DEADLINE" : "APPOINTMENT");
  const [leadMinutes, setLeadMinutes] = useState(15);
  const [customTime, setCustomTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const all = await apiFetch<Reminder[]>("/api/reminders");
    setItems(all.filter((item) => (taskId && item.taskId === taskId) || (eventId && item.eventId === eventId)));
  }, [taskId, eventId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load reminders"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch<Reminder>("/api/reminders", {
        method: "POST",
        body: JSON.stringify({
          type,
          taskId: taskId || null,
          eventId: eventId || null,
          scheduledAt:
            type === "CUSTOM" && customTime ? dateTimeInTimezoneToISO(customTime, user?.timezone || "UTC") : null,
          leadMinutes: type === "CUSTOM" ? null : leadMinutes,
        }),
      });
      setCustomTime("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create reminder");
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    try {
      await apiFetch<void>(`/api/reminders/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not cancel reminder");
    }
  }

  async function retry(item: Reminder) {
    try {
      await apiFetch<Reminder>(`/api/reminders/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({
          type: item.type,
          taskId: item.taskId,
          eventId: item.eventId,
          scheduledAt: item.type === "CUSTOM" ? item.scheduledAt : null,
          leadMinutes: item.leadMinutes,
        }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not retry reminder");
    }
  }

  return (
    <section className="lifeos-card space-y-3 p-4 sm:p-5">
      <div>
        <h3 className="font-semibold text-white">Reminders</h3>
        <p className="text-xs text-[#8F9BB3]">In-app notifications appear here when the reminder time arrives.</p>
      </div>
      {items.length > 0 && (
        <ul className="divide-y divide-white/10">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-sm text-[#E2E8F5]">
              <span>
                {item.type.replaceAll("_", " ")} · {new Date(item.scheduledAt).toLocaleString()}{" "}
                <span className="text-xs text-[#8F9BB3]">({item.status.toLowerCase()})</span>
              </span>
              <span className="flex gap-3">
                {item.status === "FAILED" && (
                  <button onClick={() => void retry(item)} className="text-xs text-[#4FD1FF] underline">
                    Retry
                  </button>
                )}
                {item.status !== "SENT" && (
                  <button onClick={() => void cancel(item.id)} className="text-xs text-red-400 underline">
                    Cancel
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-[#C5CDE0]">
          Type
          <select
            aria-label="Reminder type"
            value={type}
            onChange={(e) => setType(e.target.value as ReminderType)}
            className="lifeos-input mt-1 block w-auto"
          >
            {taskId && (
              <>
                <option value="TASK_DEADLINE">Before task deadline</option>
                <option value="OVERDUE">After task is overdue</option>
              </>
            )}
            {eventId && <option value="APPOINTMENT">Before appointment</option>}
            <option value="CUSTOM">Custom time</option>
          </select>
        </label>
        {type === "CUSTOM" ? (
          <label className="text-xs text-[#C5CDE0]">
            Reminder time
            <input
              aria-label="Custom reminder time"
              type="datetime-local"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="lifeos-input mt-1 block w-auto"
            />
          </label>
        ) : (
          <label className="text-xs text-[#C5CDE0]">
            Minutes {type === "OVERDUE" ? "after due time" : "before"}
            <input
              aria-label="Reminder offset in minutes"
              type="number"
              min="0"
              max="525600"
              value={leadMinutes}
              onChange={(e) => setLeadMinutes(Number(e.target.value))}
              className="lifeos-input mt-1 block w-32"
            />
          </label>
        )}
        <button
          disabled={busy || (type === "CUSTOM" && !customTime)}
          onClick={() => void create()}
          className="lifeos-btn-primary px-3 py-2"
        >
          {busy ? "Saving..." : "Add reminder"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </section>
  );
}
