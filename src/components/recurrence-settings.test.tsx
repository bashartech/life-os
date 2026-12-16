import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RecurrenceSettings } from "@/components/recurrence-settings";
import { apiFetch, type RecurrenceRule } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
vi.mock("@/components/auth-context", () => ({ useAuth: () => ({ user: { timezone: "Asia/Karachi" } }) }));

const rule: RecurrenceRule = {
  id: "rule-1", taskId: "task-1", eventId: null, frequency: "WEEKLY", interval: 1,
  daysOfWeek: ["MONDAY"], endDate: null, timezone: "Asia/Karachi", status: "ACTIVE",
  createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
};

describe("RecurrenceSettings", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("loads and updates the root series schedule", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(rule).mockResolvedValueOnce({ ...rule, interval: 2 });
    render(<RecurrenceSettings resource="tasks" resourceId="task-1" />);
    expect(await screen.findByText("Active weekly series · every 1 · no end date")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Repeat every"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save series" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Recurrence saved.");
    expect(vi.mocked(apiFetch).mock.calls[1][0]).toBe("/api/tasks/task-1/recurrence");
    expect(JSON.parse(String(vi.mocked(apiFetch).mock.calls[1][1]?.body))).toMatchObject({ interval: 2, timezone: "Asia/Karachi" });
  });
});
