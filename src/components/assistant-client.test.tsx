import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiFetchMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ apiFetch: apiFetchMock }));

import { AssistantClient } from "@/components/assistant-client";

const conversationId = "72a40a77-22e4-4848-b240-358a53b113a9";
const created = { id: conversationId, title: "New conversation", createdAt: "2026-12-16T00:00:00Z", updatedAt: "2026-12-16T00:00:00Z" };
let assistantReply = "Proposal: Mark ‘Submit project report’ as completed?";
let proposalActionType: string | null = "COMPLETE_TASK";
const proposal = {
  id: "01872e88-d706-45be-9875-86d994095bee", role: "ASSISTANT", type: "PROPOSAL",
  content: "Proposal: Mark ‘Submit project report’ as completed?", createdAt: "2026-12-16T00:00:00Z",
  approvalStatus: "PENDING", actionType: "COMPLETE_TASK", actionTargetId: "f5537318-8ec6-4fee-afb7-a33a633d9f2e",
  actionPayload: null,
};

describe("AssistantClient proposal review", () => {
  beforeEach(() => {
    assistantReply = "Proposal: Mark ‘Submit project report’ as completed?";
    proposalActionType = "COMPLETE_TASK";
    apiFetchMock.mockReset().mockImplementation(async (path: string, options?: RequestInit) => {
      if (path === "/api/ai/conversations" && !options?.method) return [];
      if (path === "/api/ai/conversations" && options?.method === "POST") return created;
      if (path.startsWith("/assistant/conversations/")) {
        return { ...created, messages: [
          { ...proposal, id: "user-message", role: "USER", type: "CHAT", approvalStatus: null },
          { ...proposal, content: assistantReply, actionType: proposalActionType },
        ] };
      }
      if (path.endsWith("/decision")) {
        return { ...created, messages: [
          { ...proposal, id: "user-message", role: "USER", type: "CHAT", approvalStatus: null },
          { ...proposal, approvalStatus: "APPROVED" },
        ] };
      }
      throw new Error(`Unexpected API request: ${path}`);
    });
  });

  it("shows that approving a task proposal completes the task", async () => {
    const user = userEvent.setup();
    render(<AssistantClient />);
    await waitFor(() => expect(screen.getByText("What would you like help with?")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Message the LifeOS assistant"), { target: { value: "Plan my day" } });
    await user.click(screen.getByRole("button", { name: "Send" }));
    const approve = await screen.findByRole("button", { name: "Approve & complete task" });
    expect(screen.getByText("Approving will mark the named task as completed.")).toBeInTheDocument();
    await user.click(approve);
    await waitFor(() => expect(apiFetchMock).toHaveBeenCalledWith(
      `/api/ai/conversations/${conversationId}/messages/${proposal.id}/decision`,
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ decision: "APPROVED" }) }),
    ));
    expect(await screen.findByText("Approved · task marked completed")).toBeInTheDocument();
  });

  it("renders Markdown assistant replies without raw formatting markers", async () => {
    assistantReply = "## Next steps\n\n- **Study** for the exam\n- [Open guide](https://example.com/guide)";
    const user = userEvent.setup();
    render(<AssistantClient />);
    await waitFor(() => expect(screen.getByText("What would you like help with?")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Message the LifeOS assistant"), { target: { value: "Show next steps" } });
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/Next steps/)).toBeInTheDocument();
    const messages = screen.getByLabelText("Conversation messages");
    expect(messages).toHaveTextContent("• Study for the exam");
    expect(messages).toHaveTextContent("• Open guide (https://example.com/guide)");
    expect(messages).not.toHaveTextContent("**");
    expect(messages).not.toHaveTextContent("##");
  });

  it.each([
    ["CREATE_TASK", "Approve & create task", "Approving will create this task in your task list."],
    ["UPDATE_TASK", "Approve & update task", "Approving will apply only the listed changes to this task."],
    ["DELETE_TASK", "Approve & delete task", "Approving will delete the named task. Recurring series follow their existing cancellation rules."],
  ])("shows the %s action clearly before approval", async (actionType, button, explanation) => {
    proposalActionType = actionType;
    const user = userEvent.setup();
    render(<AssistantClient />);
    await waitFor(() => expect(screen.getByText("What would you like help with?")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Message the LifeOS assistant"), { target: { value: "Please prepare the change" } });
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("button", { name: button })).toBeInTheDocument();
    expect(screen.getByText(explanation)).toBeInTheDocument();
  });
});
