import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskForm } from "@/components/task-form";
import { apiFetch, type Task } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn() }));

const createdTask: Task = {
  id: "task-1", title: "Plan week", description: null, priority: "MEDIUM", status: "PENDING",
  dueAt: null, estimatedMinutes: null, completedAt: null, categoryId: null, categoryName: null,
  createdAt: "2026-12-15T00:00:00Z", updatedAt: "2026-12-15T00:00:00Z",
};

describe("TaskForm", () => {
  beforeEach(() => {
    vi.mocked(apiFetch).mockReset();
    vi.mocked(apiFetch).mockResolvedValue([] as never);
  });

  it("shows validation feedback and does not submit an empty task", async () => {
    const user = userEvent.setup();
    render(<TaskForm onSaved={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Create task" }));

    expect(await screen.findByText("Title is required")).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("creates a categorized task and returns the saved task to its parent", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path === "/api/categories") return [{ id: "cat-1", name: "Work", color: null, createdAt: "2026-12-15T00:00:00Z" }] as never;
      return createdTask as never;
    });
    render(<TaskForm onSaved={onSaved} />);

    await user.type(screen.getByLabelText("Title"), "Plan week");
    await user.selectOptions(screen.getByLabelText("Priority"), "HIGH");
    await user.selectOptions(screen.getByLabelText("Category"), "cat-1");
    await user.type(screen.getByLabelText("Estimated minutes"), "30");
    await user.click(screen.getByRole("button", { name: "Create task" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(createdTask));
    expect(apiFetch).toHaveBeenLastCalledWith("/api/tasks", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ title: "Plan week", description: null, priority: "HIGH", status: "PENDING", dueAt: null, estimatedMinutes: 30, categoryId: "cat-1" }),
    }));
  });
});
