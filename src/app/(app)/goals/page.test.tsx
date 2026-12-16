import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GoalsPage from "@/app/(app)/goals/page";
import { apiFetch } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

describe("GoalsPage", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("shows the empty state and opens the goal form", async () => {
    vi.mocked(apiFetch).mockResolvedValue([]);
    render(<GoalsPage />);
    expect(await screen.findByText("No goals yet. Create one to start tracking progress.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New goal" }));
    expect(screen.getByRole("heading", { name: "Create a goal" })).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeRequired();
  });

  it("submits a goal with an optional target date", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce([]).mockResolvedValueOnce({}).mockResolvedValueOnce([]);
    render(<GoalsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "New goal" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Run a 10K" } });
    fireEvent.change(screen.getByLabelText("Target date"), { target: { value: "2027-05-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Goal created.");
    expect(vi.mocked(apiFetch).mock.calls[1][0]).toBe("/api/goals");
    expect(JSON.parse(String(vi.mocked(apiFetch).mock.calls[1][1]?.body))).toMatchObject({ title: "Run a 10K", targetDate: "2027-05-01" });
  });
});
