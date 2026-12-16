import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/(app)/dashboard/page";
import { apiFetch, type DashboardData } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
vi.mock("@/components/auth-context", () => ({ useAuth: () => ({ user: { timezone: "Asia/Karachi" } }) }));

const dashboard: DashboardData = {
  taskTotals: 3, completedTasks: 1, pendingTasks: 1, overdueTasks: 1, dueTodayCount: 1,
  dueToday: [{ id: "today-1", title: "Finish outline", status: "IN_PROGRESS", priority: "HIGH", dueAt: "2026-12-15T10:00:00Z", categoryName: "Work" }],
  upcomingAppointments: [], activeGoals: [], goalProgressSummary: { activeGoals: 0, completedGoals: 0, averageProgressPercent: 0 },
  recentActivities: [{ taskId: "today-1", title: "Finish outline", status: "IN_PROGRESS", updatedAt: "2026-12-15T08:00:00Z" }],
  upcomingReminders: [],
};

describe("DashboardPage", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("shows live task metrics, today tasks, recent activity, and empty future sections", async () => {
    vi.mocked(apiFetch).mockResolvedValue(dashboard);
    render(<DashboardPage />);

    expect(await screen.findAllByRole("link", { name: "Finish outline" })).toHaveLength(2);
    expect(screen.getByText("Total tasks").parentElement).toHaveTextContent("3");
    expect(screen.getByText("Completed").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Open tasks").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Overdue").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Upcoming appointments")).toBeInTheDocument();
    expect(screen.getByText("Create a goal")).toBeInTheDocument();
    expect(screen.getByText("Upcoming reminders will appear here.")).toBeInTheDocument();
  });

  it("shows a loading state before the dashboard request completes", () => {
    vi.mocked(apiFetch).mockResolvedValue(dashboard);
    render(<DashboardPage />);

    expect(screen.getByText("Loading your dashboard…")).toBeInTheDocument();
  });
});
