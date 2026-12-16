"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth-context";
import { apiFetch, type CalendarEvent, type EventStatus, type EventType } from "@/lib/api";
import { RecurrenceSettings } from "@/components/recurrence-settings";
import { ReminderSettings } from "@/components/reminder-settings";
import {
  addCalendarDays,
  addCalendarMonths,
  dateAtTimezone,
  dateTimeInTimezoneToISO,
  dateTimeInputValue,
  firstDayOfMonth,
  localDateTimeStartToISO,
  nextMonthFirstDay,
} from "@/lib/timezone";

type View = "day" | "week" | "month";
type Draft = {
  title: string;
  description: string;
  startAt: string;
  endAt: string;
  eventType: EventType;
  location: string;
  status: EventStatus;
};
const emptyDraft: Draft = {
  title: "",
  description: "",
  startAt: "",
  endAt: "",
  eventType: "APPOINTMENT",
  location: "",
  status: "SCHEDULED",
};

function displayDate(value: string, timeZone: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(new Date(value));
}

export function CalendarView({ appointmentsOnly = false }: { appointmentsOnly?: boolean }) {
  const { user } = useAuth();
  const timeZone = user?.timezone || "UTC";
  const [selectedDate, setSelectedDate] = useState(() => dateAtTimezone(new Date(), timeZone));
  const [view, setView] = useState<View>("week");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedRecurrenceId, setSelectedRecurrenceId] = useState<string | null>(null);
  const [selectedReminderId, setSelectedReminderId] = useState<string | null>(null);
  const [createdEventId, setCreatedEventId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const range = useMemo(() => {
    if (appointmentsOnly) return [selectedDate, addCalendarDays(selectedDate, 90)] as const;
    if (view === "day") return [selectedDate, addCalendarDays(selectedDate, 1)] as const;
    if (view === "week") {
      const weekday = new Date(`${selectedDate}T00:00:00Z`).getUTCDay();
      const start = addCalendarDays(selectedDate, -weekday);
      return [start, addCalendarDays(start, 7)] as const;
    }
    const start = firstDayOfMonth(selectedDate);
    return [start, nextMonthFirstDay(selectedDate)] as const;
  }, [appointmentsOnly, selectedDate, view]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const from = encodeURIComponent(localDateTimeStartToISO(range[0], timeZone));
      const to = encodeURIComponent(localDateTimeStartToISO(range[1], timeZone));
      const result = await apiFetch<CalendarEvent[]>(`/api/calendar/events?from=${from}&to=${to}`);
      setEvents(appointmentsOnly ? result.filter((event) => event.eventType === "APPOINTMENT") : result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load calendar events");
    } finally {
      setLoading(false);
    }
  }, [appointmentsOnly, range, timeZone]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function openNew(type: EventType = "APPOINTMENT") {
    setEditingId(null);
    setDraft({ ...emptyDraft, eventType: type });
    setShowForm(true);
    setError(null);
    setMessage(null);
  }

  function openEdit(event: CalendarEvent) {
    setEditingId(event.id);
    setDraft({
      title: event.title,
      description: event.description || "",
      startAt: dateTimeInputValue(event.startAt, timeZone),
      endAt: dateTimeInputValue(event.endAt, timeZone),
      eventType: event.eventType,
      location: event.location || "",
      status: event.status,
    });
    setShowForm(true);
    setError(null);
    setMessage(null);
  }

  async function saveEvent(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const payload = {
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        startAt: dateTimeInTimezoneToISO(draft.startAt, timeZone),
        endAt: dateTimeInTimezoneToISO(draft.endAt, timeZone),
        eventType: draft.eventType,
        location: draft.location.trim() || null,
        status: draft.status,
      };
      if (editingId) {
        await apiFetch(`/api/calendar/events/${editingId}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        const created = await apiFetch<CalendarEvent>("/api/calendar/events", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setCreatedEventId(created.id);
      }
      setShowForm(false);
      setMessage(editingId ? "Event updated." : "Event created.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save event");
    }
  }

  async function updateStatus(event: CalendarEvent, status: EventStatus) {
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/calendar/events/${event.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setMessage(status === "CANCELLED" ? "Event cancelled." : "Event restored.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update event");
    }
  }

  async function removeEvent(event: CalendarEvent) {
    if (
      !confirm(
        event.recurrenceOccurrenceAt
          ? `Delete this occurrence of “${event.title}”? The series will continue.`
          : `Delete “${event.title}”?`,
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await apiFetch<void>(`/api/calendar/events/${event.id}`, { method: "DELETE" });
      setMessage("Event deleted.");
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete event");
    }
  }

  function shiftDate(direction: number) {
    const amount = appointmentsOnly ? 30 : view === "day" ? 1 : view === "week" ? 7 : 0;
    if (amount) setSelectedDate((date) => addCalendarDays(date, amount * direction));
    else setSelectedDate((date) => addCalendarMonths(date, direction));
  }

  const visibleEvents = [...events].sort((a, b) => a.startAt.localeCompare(b.startAt));
  const title = appointmentsOnly ? "Appointments" : "Calendar";
  const headerDate = appointmentsOnly
    ? "Upcoming appointments"
    : view === "day"
      ? displayDate(`${selectedDate}T12:00:00Z`, "UTC", { dateStyle: "full" })
      : view === "month"
        ? displayDate(`${firstDayOfMonth(selectedDate)}T12:00:00Z`, "UTC", { month: "long", year: "numeric" })
        : `${displayDate(`${range[0]}T12:00:00Z`, "UTC", { month: "short", day: "numeric" })} – ${displayDate(
            `${addCalendarDays(range[1], -1)}T12:00:00Z`,
            "UTC",
            { month: "short", day: "numeric", year: "numeric" },
          )}`;

  function eventCard(event: CalendarEvent) {
    return (
      <div key={event.id}>
        <article
          className={`rounded-xl border p-3 ${
            event.status === "CANCELLED"
              ? "border-white/10 bg-white/[0.03] opacity-65"
              : "border-[#246BFD]/35 bg-[#246BFD]/12"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">{event.title}</p>
              <p className="mt-1 text-xs text-[#C5CDE0]">
                {displayDate(event.startAt, timeZone, { dateStyle: "medium", timeStyle: "short" })} –{" "}
                {displayDate(event.endAt, timeZone, { timeStyle: "short" })}
              </p>
              <p className="mt-1 text-xs text-[#8F9BB3]">
                {event.eventType === "APPOINTMENT" ? "Appointment" : "Event"}
                {event.location ? ` · ${event.location}` : ""}
                {event.status === "CANCELLED" ? " · Cancelled" : ""}
                {event.recurrenceOccurrenceAt ? " · Repeating occurrence" : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => openEdit(event)} className="text-xs text-[#C5CDE0] underline hover:text-white">
                Edit
              </button>
              <button
                onClick={() => setSelectedRecurrenceId((current) => (current === event.id ? null : event.id))}
                className="text-xs text-[#4FD1FF] underline hover:text-white"
              >
                {selectedRecurrenceId === event.id
                  ? "Close series"
                  : event.recurrenceOccurrenceAt
                    ? "Manage series"
                    : "Repeat"}
              </button>
              <button
                onClick={() => setSelectedReminderId((current) => (current === event.id ? null : event.id))}
                className="text-xs text-[#4FD1FF] underline hover:text-white"
              >
                {selectedReminderId === event.id ? "Close reminders" : "Remind me"}
              </button>
              {event.status === "SCHEDULED" ? (
                <button
                  onClick={() => void updateStatus(event, "CANCELLED")}
                  className="text-xs text-amber-300 underline"
                >
                  {event.recurrenceOccurrenceAt ? "Cancel occurrence" : "Cancel"}
                </button>
              ) : (
                <button onClick={() => void updateStatus(event, "SCHEDULED")} className="text-xs text-emerald-300 underline">
                  Restore
                </button>
              )}
              {!event.recurrenceOccurrenceAt && (
                <button onClick={() => void removeEvent(event)} className="text-xs text-red-400 underline">
                  Delete
                </button>
              )}
            </div>
          </div>
        </article>
        {selectedRecurrenceId === event.id && (
          <div className="mt-2">
            <RecurrenceSettings resource="calendar/events" resourceId={event.id} onChanged={() => void load()} />
          </div>
        )}
        {selectedReminderId === event.id && (
          <div className="mt-2">
            <ReminderSettings key={`${event.id}:${event.startAt}`} eventId={event.id} />
          </div>
        )}
      </div>
    );
  }

  const dates =
    appointmentsOnly || view === "day"
      ? [selectedDate]
      : view === "week"
        ? Array.from({ length: 7 }, (_, index) => addCalendarDays(range[0], index))
        : (() => {
            const count =
              (Date.parse(`${nextMonthFirstDay(selectedDate)}T00:00:00Z`) -
                Date.parse(`${range[0]}T00:00:00Z`)) /
              86_400_000;
            return Array.from({ length: count }, (_, index) => addCalendarDays(range[0], index));
          })();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
          <p className="text-sm text-[#C5CDE0]">Times shown in {timeZone}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => openNew("APPOINTMENT")} className="lifeos-btn-primary px-3 py-2">
            New appointment
          </button>
          {!appointmentsOnly && (
            <button onClick={() => openNew("EVENT")} className="lifeos-btn-secondary px-3 py-2">
              New event
            </button>
          )}
        </div>
      </div>

      {!appointmentsOnly && (
        <div className="lifeos-card flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="flex items-center gap-2">
            <button aria-label="Previous period" onClick={() => shiftDate(-1)} className="lifeos-btn-secondary px-3 py-1.5">
              ‹
            </button>
            <button
              onClick={() => setSelectedDate(dateAtTimezone(new Date(), timeZone))}
              className="lifeos-btn-secondary px-3 py-1.5 text-sm"
            >
              Today
            </button>
            <button aria-label="Next period" onClick={() => shiftDate(1)} className="lifeos-btn-secondary px-3 py-1.5">
              ›
            </button>
            <h2 className="ml-2 font-medium text-white">{headerDate}</h2>
          </div>
          <div className="flex rounded-lg border border-white/10 bg-[#090C12] p-1">
            {(["day", "week", "month"] as const).map((option) => (
              <button
                key={option}
                onClick={() => setView(option)}
                className={`rounded-md px-3 py-1 text-sm capitalize transition-colors ${
                  view === option ? "bg-[#246BFD] text-white" : "text-[#8F9BB3] hover:text-white"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}

      {appointmentsOnly && <h2 className="font-medium text-[#E2E8F5]">{headerDate} · next 90 days</h2>}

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

      {createdEventId && (
        <section className="space-y-3">
          <div className="text-right">
            <button onClick={() => setCreatedEventId(null)} className="text-sm text-[#4FD1FF] underline">
              Close recurrence setup
            </button>
          </div>
          <RecurrenceSettings resource="calendar/events" resourceId={createdEventId} onChanged={() => void load()} />
        </section>
      )}

      {showForm && (
        <form onSubmit={saveEvent} className="lifeos-card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-white">{editingId ? "Edit event" : "Create event"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-sm text-[#8F9BB3] underline hover:text-white">
              Close
            </button>
          </div>
          <label className="block text-sm text-[#E2E8F5]">
            Title
            <input
              required
              maxLength={200}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="lifeos-input mt-1.5"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[#E2E8F5]">
              Type
              <select
                value={draft.eventType}
                onChange={(e) => setDraft({ ...draft, eventType: e.target.value as EventType })}
                className="lifeos-input mt-1.5"
              >
                <option value="APPOINTMENT">Appointment</option>
                <option value="EVENT">Event</option>
              </select>
            </label>
            <label className="block text-sm text-[#E2E8F5]">
              Status
              <select
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as EventStatus })}
                className="lifeos-input mt-1.5"
              >
                <option value="SCHEDULED">Scheduled</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </label>
            <label className="block text-sm text-[#E2E8F5]">
              Starts
              <input
                required
                type="datetime-local"
                value={draft.startAt}
                onChange={(e) => setDraft({ ...draft, startAt: e.target.value })}
                className="lifeos-input mt-1.5"
              />
            </label>
            <label className="block text-sm text-[#E2E8F5]">
              Ends
              <input
                required
                type="datetime-local"
                value={draft.endAt}
                onChange={(e) => setDraft({ ...draft, endAt: e.target.value })}
                className="lifeos-input mt-1.5"
              />
            </label>
            <label className="block text-sm text-[#E2E8F5] sm:col-span-2">
              Location
              <input
                maxLength={255}
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                className="lifeos-input mt-1.5"
              />
            </label>
          </div>
          <label className="block text-sm text-[#E2E8F5]">
            Description
            <textarea
              maxLength={5000}
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              className="lifeos-input mt-1.5"
            />
          </label>
          <button className="lifeos-btn-primary">{editingId ? "Save changes" : "Create"}</button>
        </form>
      )}

      {loading && (
        <p role="status" aria-live="polite" className="lifeos-card p-5 text-sm text-[#C5CDE0]">
          Loading events…
        </p>
      )}
      {!loading && appointmentsOnly && visibleEvents.length === 0 && (
        <p className="lifeos-card p-6 text-center text-sm text-[#8F9BB3]">No appointments in the next 90 days.</p>
      )}
      {!loading && appointmentsOnly && <div className="space-y-3">{visibleEvents.map(eventCard)}</div>}

      {!loading && !appointmentsOnly && view === "day" && (
        <section className="lifeos-card min-h-60 space-y-3 p-4">
          <h3 className="font-medium text-white">{headerDate}</h3>
          {visibleEvents.map(eventCard)}
          {visibleEvents.length === 0 && (
            <p className="py-8 text-center text-sm text-[#8F9BB3]">No events scheduled for this day.</p>
          )}
        </section>
      )}

      {!loading && !appointmentsOnly && view === "week" && (
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
          {dates.map((date) => {
            const dayEvents = visibleEvents.filter((event) => dateAtTimezone(new Date(event.startAt), timeZone) === date);
            return (
              <div key={date} className="lifeos-card min-h-44 p-3">
                <h3 className="mb-3 text-sm font-medium text-[#E2E8F5]">
                  {displayDate(`${date}T12:00:00Z`, "UTC", { weekday: "short", month: "short", day: "numeric" })}
                </h3>
                <div className="space-y-2">
                  {dayEvents.map(eventCard)}
                  {dayEvents.length === 0 && <p className="text-xs text-[#79859E]">No events</p>}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {!loading && !appointmentsOnly && view === "month" && (
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {dates.map((date) => {
            const dayEvents = visibleEvents.filter((event) => dateAtTimezone(new Date(event.startAt), timeZone) === date);
            return (
              <div key={date} className="lifeos-card min-h-32 p-2.5">
                <h3 className="mb-2 text-xs font-medium text-[#8F9BB3]">
                  {displayDate(`${date}T12:00:00Z`, "UTC", { weekday: "short", day: "numeric" })}
                </h3>
                <div className="space-y-1">
                  {dayEvents.map((event) => (
                    <button
                      key={event.id}
                      onClick={() => openEdit(event)}
                      className={`block w-full truncate rounded px-1.5 py-1 text-left text-xs ${
                        event.status === "CANCELLED"
                          ? "bg-white/5 text-[#8F9BB3] line-through"
                          : "border border-[#246BFD]/35 bg-[#246BFD]/18 text-[#BAE6FD]"
                      }`}
                    >
                      {displayDate(event.startAt, timeZone, { timeStyle: "short" })} {event.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {!appointmentsOnly && (
        <div className="text-right">
          <Link href="/appointments" className="text-sm text-[#4FD1FF] underline hover:text-white">
            Appointment list
          </Link>
        </div>
      )}
    </div>
  );
}
