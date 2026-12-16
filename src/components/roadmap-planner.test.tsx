import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiFetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ apiFetch: apiFetchMock }));

import { RoadmapPlanner } from "@/components/roadmap-planner";

const plan = { goal: { title: "Certification prep", description: "Study plan", targetDate: null }, availableHoursPerWeek: null, milestones: [
  { title: "Foundations", description: null, dueDate: null, tasks: [{ title: "Review fundamentals", description: null, priority: "HIGH", dueAt: null, estimatedMinutes: 60, dependsOn: [] }] },
] };
const draft = { id: "draft-1", title: "Certification prep", plan, status: "DRAFT", approvedGoalId: null, createdAt: "2026-12-16T00:00:00Z", updatedAt: "2026-12-16T00:00:00Z" };

describe("RoadmapPlanner", () => {
  beforeEach(() => {
    let generated = false;
    let approved = false;
    apiFetchMock.mockReset().mockImplementation(async (path: string, options?: RequestInit) => {
      if (path === "/api/ai/roadmaps" && !options?.method) return generated ? [{ ...draft, status: approved ? "APPROVED" : "DRAFT", approvedGoalId: approved ? "goal-1" : null }] : [];
      if (path === "/api/ai/roadmaps/generate") { generated = true; return draft; }
      if (path === "/api/ai/roadmaps/draft-1" && options?.method === "PUT") return draft;
      if (path === "/api/ai/roadmaps/draft-1/approve") { approved = true; return { ...draft, status: "APPROVED", approvedGoalId: "goal-1" }; }
      throw new Error(`Unexpected request ${path}`);
    });
  });

  it("lets the user review, save, and approve the generated draft", async () => {
    const user = userEvent.setup();
    render(<RoadmapPlanner />);
    await waitFor(() => expect(screen.getByText("Your roadmap drafts will appear here.")).toBeInTheDocument());
    await user.type(screen.getByLabelText("What do you want to accomplish?"), "Prepare for certification");
    await user.click(screen.getByRole("button", { name: "Generate draft" }));
    expect(await screen.findByDisplayValue("Certification prep")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save edits" }));
    await waitFor(() => expect(apiFetchMock).toHaveBeenCalledWith("/api/ai/roadmaps/draft-1", expect.objectContaining({ method: "PUT" })));
    await user.click(screen.getByRole("button", { name: "Approve & create goal, milestones and tasks" }));
    expect(await screen.findByText(/Roadmap approved and saved as a LifeOS goal/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open goal" })).toHaveAttribute("href", "/goals/goal-1");
  });
});
