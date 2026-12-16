import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CalendarView } from "@/components/calendar-view";
import { apiFetch } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));
vi.mock("@/components/auth-context", () => ({ useAuth: () => ({ user: { timezone: "Asia/Karachi" } }) }));

describe("CalendarView", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("shows appointment start and end times in the profile timezone", async () => {
    vi.mocked(apiFetch).mockResolvedValue([{
      id: "visit-1", title: "Dentist", description: null, startAt: "2026-12-16T09:00:00Z", endAt: "2026-12-16T10:00:00Z",
      eventType: "APPOINTMENT", location: "Clinic", status: "SCHEDULED", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
    }]);
    render(<CalendarView appointmentsOnly />);
    expect(await screen.findByText("Dentist")).toBeInTheDocument();
    expect(screen.getByText(/2:00 pm – 3:00 pm/i)).toBeInTheDocument();
    expect(screen.getByText("Times shown in Asia/Karachi.")).toBeInTheDocument();
  });
});
