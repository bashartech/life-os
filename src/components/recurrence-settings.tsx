"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth-context";
import { apiFetch, type RecurrenceFrequency, type RecurrenceRule } from "@/lib/api";

const weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const weekLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function RecurrenceSettings({
  resource,
  resourceId,
  onChanged,
}: {
  resource: "tasks" | "calendar/events";
  resourceId: string;
  onChanged?: () => void;
}) {
  const { user } = useAuth();
  const [rule, setRule] = useState<RecurrenceRule | null>(null);
  const [seriesId, setSeriesId] = useState(resourceId);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("WEEKLY");
  const [interval, setInterval] = useState("1");
  const [days, setDays] = useState<string[]>([]);
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const path = useCallback((id: string) => `/api/${resource}/${id}/recurrence`, [resource]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadFailed(false);
    try {
      const data = await apiFetch<RecurrenceRule>(path(resourceId));
      setRule(data);
      setSeriesId(resource === "tasks" ? data.taskId || resourceId : data.eventId || resourceId);
      setFrequency(data.frequency);
      setInterval(String(data.interval));
      setDays(data.daysOfWeek);
      setEndDate(data.endDate || "");
    } catch (e) {
      const text = e instanceof Error ? e.message : "Could not load recurrence";
      if (/not found/i.test(text)) {
        setRule(null);
        setSeriesId(resourceId);
      } else {
        setError(text);
        setLoadFailed(true);
      }
    } finally {
      setLoading(false);
    }
  }, [path, resource, resourceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save() {
    if (savingRef.current || loadFailed) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const request = {
        frequency,
        interval: Number(interval),
        daysOfWeek: frequency === "WEEKLY" ? days : [],
        endDate: endDate || null,
        timezone: user?.timezone || "UTC",
      };
      const result = await apiFetch<RecurrenceRule>(path(seriesId), {
        method: rule ? "PUT" : "POST",
        body: JSON.stringify(request),
      });
      setRule(result);
      setSeriesId(resource === "tasks" ? result.taskId || seriesId : result.eventId || seriesId);
      setMessage("Recurrence saved. Upcoming occurrences are being generated.");
      onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save recurrence");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function cancelSeries() {
    if (!confirm("Cancel this series? Existing completed or edited occurrences will remain.")) return;
    setError(null);
    setMessage(null);
    try {
      await apiFetch<void>(path(seriesId), { method: "DELETE" });
      if (rule) setRule({ ...rule, status: "CANCELLED" });
      setMessage("Future occurrences in this series were cancelled.");
      onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not cancel the series");
    }
  }

  return (
    <section className="lifeos-card space-y-3 p-5">
      <div>
        <h2 className="font-semibold text-white">Repeat schedule</h2>
        <p className="text-xs text-[#8F9BB3]">
          Each occurrence is independent. Editing or cancelling one occurrence does not alter the series.
        </p>
      </div>
      {loading && (
        <p role="status" aria-live="polite" className="text-sm text-[#8F9BB3]">
          Loading recurrence…
        </p>
      )}
      {!loading && (
        <>
          {rule && (
            <p
              className={`rounded-lg px-3 py-2 text-sm ${
                rule.status === "ACTIVE"
                  ? "lifeos-alert-info"
                  : "border border-white/10 bg-white/5 text-[#C5CDE0]"
              }`}
            >
              {rule.status === "ACTIVE"
                ? `Active ${rule.frequency.toLowerCase()} series · every ${rule.interval}${
                    rule.endDate ? ` · through ${rule.endDate}` : " · no end date"
                  }`
                : "Series cancelled"}
            </p>
          )}
          {rule && (resource === "tasks" ? rule.taskId : rule.eventId) !== resourceId && (
            <p className="text-xs text-[#8F9BB3]">
              This is one occurrence. Saving here changes the series schedule; changes to this individual item remain
              separate.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm text-[#E2E8F5]">
              Frequency
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                className="lifeos-input mt-1.5"
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </label>
            <label className="text-sm text-[#E2E8F5]">
              Repeat every
              <input
                type="number"
                min="1"
                max="365"
                value={interval}
                onChange={(e) => setInterval(e.target.value)}
                className="lifeos-input mt-1.5"
              />
            </label>
            <label className="text-sm text-[#E2E8F5]">
              End date (optional)
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="lifeos-input mt-1.5"
              />
            </label>
          </div>
          {frequency === "WEEKLY" && (
            <fieldset>
              <legend className="text-sm text-[#E2E8F5]">
                Days of week <span className="text-xs text-[#8F9BB3]">(defaults to the start day)</span>
              </legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {weekdays.map((day, index) => (
                  <label key={day} className="flex items-center gap-1.5 text-sm text-[#C5CDE0]">
                    <input
                      type="checkbox"
                      checked={days.includes(day)}
                      onChange={(e) =>
                        setDays((prev) =>
                          e.target.checked ? [...prev, day] : prev.filter((value) => value !== day),
                        )
                      }
                    />
                    {weekLabels[index]}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="text-sm text-emerald-300">
              {message}
            </p>
          )}
          {loadFailed && (
            <button onClick={() => void load()} className="text-sm text-[#4FD1FF] underline">
              Retry loading schedule
            </button>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void save()}
              disabled={saving || loadFailed || !interval || Number(interval) < 1 || Number(interval) > 365}
              className="lifeos-btn-primary px-3 py-2"
            >
              {saving ? "Saving..." : rule ? "Save series" : "Start series"}
            </button>
            {rule?.status === "ACTIVE" && (
              <button
                onClick={() => void cancelSeries()}
                className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-sm text-amber-300 hover:bg-amber-500/20"
              >
                Cancel series
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
