"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, type NotificationItem } from "@/lib/api";

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [rows, count] = await Promise.all([
        apiFetch<NotificationItem[]>("/api/notifications"),
        apiFetch<{ count: number }>("/api/notifications/unread-count"),
      ]);
      setItems(rows);
      setUnread(count.count);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    const polling = window.setInterval(() => {
      void load();
    }, 30000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(polling);
    };
  }, [load]);

  async function setRead(item: NotificationItem, read: boolean) {
    try {
      await apiFetch<NotificationItem>(`/api/notifications/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ read }),
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update notification");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Notifications</h1>
        <p className="text-sm text-[#C5CDE0]">{unread} unread · refreshes automatically every 30 seconds.</p>
      </div>

      {error && (
        <div role="alert" className="lifeos-alert-error flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm">
          <span>{error}</span>
          <button onClick={() => void load()} className="min-h-10 underline hover:text-white">
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p role="status" aria-live="polite" className="lifeos-card p-5 text-sm text-[#C5CDE0]">
          Loading notifications…
        </p>
      ) : items.length === 0 ? (
        <p className="lifeos-card p-6 text-center text-sm text-[#8F9BB3]">
          No notifications yet. Notifications appear here when reminders are due.
        </p>
      ) : (
        <ul aria-label="Your notifications" className="lifeos-card divide-y divide-white/10 overflow-hidden">
          {items.map((item) => (
            <li
              key={item.id}
              className={`flex flex-wrap items-start justify-between gap-3 p-4 ${
                item.readAt ? "" : "bg-[#246BFD]/10"
              }`}
            >
              <div>
                <p className="font-medium text-white">
                  {item.title}
                  {!item.readAt && (
                    <span className="ml-2 rounded-full border border-[#4FD1FF]/35 bg-[#246BFD]/25 px-2 py-0.5 text-xs text-[#BAE6FD]">
                      New
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-[#C5CDE0]">{item.message}</p>
                <time className="mt-2 block text-xs text-[#8F9BB3]">
                  {new Date(item.createdAt).toLocaleString()}
                </time>
              </div>
              <button
                onClick={() => void setRead(item, !item.readAt)}
                className="min-h-10 text-sm text-[#4FD1FF] underline hover:text-white"
              >
                {item.readAt ? "Mark unread" : "Mark read"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
