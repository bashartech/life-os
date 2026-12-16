import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TasksPage from "@/app/(app)/tasks/page";
import { apiFetch, type Task } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

const task: Task = {
  id: "task-2", title: "Read architecture", description: "Review the module plan", priority: "HIGH", status: "PENDING",
  dueAt: null, estimatedMinutes: 20, completedAt: null, categoryId: "cat-1", categoryName: "Study",
  createdAt: "2026-12-15T00:00:00Z", updatedAt: "2026-12-15T00:00:00Z",
};

describe("TasksPage", () => {
  let currentTask: Task;
  beforeEach(() => {
    currentTask = task;
    vi.mocked(apiFetch).mockReset();
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path === "/api/categories") return [{ id: "cat-1", name: "Study", color: null, createdAt: task.createdAt }] as never;
      if (path.startsWith("/api/tasks?") || path === "/api/tasks") return { items: [currentTask], page: 0, size: 50, totalItems: 1, totalPages: 1 } as never;
      if (path.endsWith("/status")) { currentTask = { ...currentTask, status: "COMPLETED", completedAt: task.createdAt }; return currentTask as never; }
      return undefined as never;
    });
  });

  it("filters the list and only marks a task complete after the API succeeds", async () => {
    const user = userEvent.setup();
    render(<TasksPage />);

    expect(await screen.findByRole("link", { name: "Read architecture" })).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Filter by status" }), "PENDING");
    await waitFor(() => expect(apiFetch).toHaveBeenCalledWith(expect.stringContaining("status=PENDING")));

    await user.click(screen.getByRole("button", { name: "Complete" }));
    expect(await screen.findByText("Task marked completed.")).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith("/api/tasks/task-2/status", expect.objectContaining({ method: "PATCH" }));
  });
});
