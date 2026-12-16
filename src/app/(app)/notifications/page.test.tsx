import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NotificationsPage from "@/app/(app)/notifications/page";
import { apiFetch, type NotificationItem } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

const notification: NotificationItem = {
  id: "notice-1", reminderId: "reminder-1", title: "Submit report", message: "Task deadline reminder",
  type: "TASK_DEADLINE", readAt: null, createdAt: "2026-12-15T09:00:00Z",
};

describe("NotificationsPage", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("shows notifications, unread count, and marks one read", async () => {
    let readAt: string | null = null;
    vi.mocked(apiFetch).mockImplementation(async (path) => {
      if (path === "/api/notifications") return [{ ...notification, readAt }] as never;
      if (path === "/api/notifications/unread-count") return { count: readAt ? 0 : 1 } as never;
      readAt = "2026-12-15T09:01:00Z";
      return { ...notification, readAt } as never;
    });
    render(<NotificationsPage />);
    expect(await screen.findByText("Submit report")).toBeInTheDocument();
    expect(screen.getByText("1 unread · refreshes automatically every 30 seconds.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark read" }));
    expect(await screen.findByRole("button", { name: "Mark unread" })).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith("/api/notifications/notice-1", { method: "PATCH", body: JSON.stringify({ read: true }) });
  });

  it("shows API failures and lets the user retry", async () => {
    vi.mocked(apiFetch)
      .mockRejectedValueOnce(new Error("Connection unavailable"))
      .mockRejectedValueOnce(new Error("Connection unavailable"))
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce({ count: 0 } as never);
    render(<NotificationsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Connection unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No notifications yet. Notifications appear here when reminders are due.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
