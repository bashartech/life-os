import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const generate = vi.hoisted(() => vi.fn());
const generateJson = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/groq-agent", () => ({ runLifeOsAgent: generate, runLifeOsJsonAgent: generateJson }));

import { POST } from "./route";

const conversationId = "72a40a77-22e4-4848-b240-358a53b113a9";

function request(headers: Record<string, string> = {}, content = "What should I do next?") {
  return new Request(`http://localhost/assistant/conversations/${conversationId}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: "LIFEOS_SESSION=session", "x-xsrf-token": "csrf", ...headers },
    body: JSON.stringify({ content }),
  }) as NextRequest;
}

describe("assistant message route", () => {
  beforeEach(() => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    generate.mockReset().mockResolvedValue("Review the task due today.");
    generateJson.mockReset().mockResolvedValue('{"targetTitle":null,"task":{}}');
    vi.stubGlobal("fetch", vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) {
        return Response.json({ id: conversationId, messages: [] });
      }
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) {
        return Response.json({ messages: [{ role: "USER", content: "Earlier question" }] });
      }
      if (url.endsWith("/api/ai/context")) return Response.json({ tasks: [{ title: "Task due today" }] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [] });
      if (url.endsWith("/api/categories")) return Response.json([]);
      throw new Error(`Unexpected backend request: ${url} ${init?.method || "GET"}`);
    }));
  });

  it("loads only the session context, generates a reply, and saves the turn with CSRF", async () => {
    const response = await POST(request(), { params: Promise.resolve({ id: conversationId }) } as never);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: conversationId });
    expect(generate).toHaveBeenCalledWith({
      history: [{ role: "USER", content: "Earlier question" }],
      message: "What should I do next?",
      context: { tasks: [{ title: "Task due today" }] },
    });
    expect(fetch).toHaveBeenCalledWith(`http://backend.test/api/ai/conversations/${conversationId}/messages`, expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ cookie: "LIFEOS_SESSION=session", "x-xsrf-token": "csrf" }),
      body: JSON.stringify({ content: "What should I do next?", assistantContent: "Review the task due today." }),
    }));
  });

  it("rejects unauthenticated or invalid requests before contacting the model", async () => {
    const unauthorized = await POST(request({ cookie: "" }), { params: Promise.resolve({ id: conversationId }) } as never);
    expect(unauthorized.status).toBe(401);
    const noCsrf = await POST(request({ "x-xsrf-token": "" }), { params: Promise.resolve({ id: conversationId }) } as never);
    expect(noCsrf.status).toBe(403);
    const invalidId = await POST(request(), { params: Promise.resolve({ id: "not-a-uuid" }) } as never);
    expect(invalidId.status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });

  it("creates a specific task-completion proposal from owned context and waits for approval", async () => {
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ tasks: [
        { id: "6322a638-6ed6-42ed-924d-47f4ad8bdcef", title: "Submit project", status: "PENDING" },
        { id: "f5537318-8ec6-4fee-afb7-a33a633d9f2e", title: "Submit project report", status: "PENDING" },
      ] });
      throw new Error(`Unexpected backend request: ${url} ${init?.method || "GET"}`);
    });
    const response = await POST(request({}, "Mark Submit project report complete"), { params: Promise.resolve({ id: conversationId }) } as never);
    expect(response.status).toBe(200);
    expect(generate).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(`http://backend.test/api/ai/conversations/${conversationId}/messages`, expect.objectContaining({
      body: JSON.stringify({
        content: "Mark Submit project report complete",
        assistantContent: "Proposal: Mark “Submit project report” as completed? Approving this will update that task's status to completed.",
        actionType: "COMPLETE_TASK",
        actionTargetId: "f5537318-8ec6-4fee-afb7-a33a633d9f2e",
      }),
    }));
  });

  it("creates a reviewable task proposal even when its title contains 'complete'", async () => {
    const content = "Create this task title is complete ai, description is complete in 10 days, priority is high, due date is 30 Dec 2026 at 5pm";
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: null, task: {
      title: "complete ai", description: "complete in 10 days", priority: "HIGH", dueAt: "2026-12-30T17:00:00+05:00",
    } }));
    const response = await POST(request({}, content), { params: Promise.resolve({ id: conversationId }) } as never);

    expect(response.status).toBe(200);
    expect(generate).not.toHaveBeenCalled();
    expect(generateJson).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(`http://backend.test/api/ai/conversations/${conversationId}/messages`, expect.objectContaining({
      body: expect.any(String),
    }));
    const saved = JSON.parse(vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`))?.[1]?.body as string);
    expect(saved.actionType).toBe("CREATE_TASK");
    expect(saved.actionPayload.title).toBe("complete ai");
    expect(saved.actionPayload.priority).toBe("HIGH");
    expect(saved.actionPayload.dueAt).toBe("2026-12-30T12:00:00.000Z");
    expect(saved.assistantContent).toContain("Proposal: Create task");
  });

  it("does not create a second task with an identical title", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: null, task: { title: "Write report" } }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ profile: { timezone: "Asia/Karachi" }, tasks: [] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Write report" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "Create a task called Write report"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    const saved = JSON.parse(saveCall?.[1]?.body as string);
    expect(saved.actionType).toBeUndefined();
    expect(saved.assistantContent).toContain("already exists");
  });

  it("resolves an exact task before proposing a partial update", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: "Prepare report", task: { priority: "URGENT" } }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ profile: { timezone: "Asia/Karachi" }, tasks: [] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Prepare report" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "Update the task Prepare report to urgent priority"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    const saved = JSON.parse(saveCall?.[1]?.body as string);
    expect(saved.actionType).toBe("UPDATE_TASK");
    expect(saved.actionTargetId).toBe("7c8b8024-3daf-4ec7-a99a-ecb2da84aee9");
    expect(saved.actionPayload).toEqual({ expectedTitle: "Prepare report", changes: { priority: "URGENT" } });
    expect(saved.assistantContent).toContain("priority: URGENT");
  });

  it("recognizes an update by task title even when the message omits the word task", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: "Prepare report", task: { priority: "URGENT" } }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ tasks: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Prepare report", status: "PENDING" }] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Prepare report" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "Change Prepare report priority to urgent"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    expect(JSON.parse(saveCall?.[1]?.body as string).actionType).toBe("UPDATE_TASK");
  });

  it("recognizes a follow-up delete of the task discussed in the conversation", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: "Prepare report", task: {} }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [
        { role: "USER", content: "Tell me about the task Prepare report" },
        { role: "ASSISTANT", content: "The task Prepare report is pending." },
      ] });
      if (url.endsWith("/api/ai/context")) return Response.json({ tasks: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Prepare report", status: "PENDING" }] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Prepare report" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "Delete it"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    expect(JSON.parse(saveCall?.[1]?.body as string).actionType).toBe("DELETE_TASK");
  });

  it("treats 'new' inside an update request as an update, not creation", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: "Prepare report", task: { title: "New report" } }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ profile: { timezone: "UTC" }, tasks: [] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Prepare report" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "Update the task Prepare report with the new title New report"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    expect(JSON.parse(saveCall?.[1]?.body as string).actionType).toBe("UPDATE_TASK");
  });

  it("creates a delete proposal for exactly one matching task", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: "Prepare report", task: {} }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ profile: { timezone: "UTC" }, tasks: [] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Prepare report" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "Delete the task Prepare report"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    const saved = JSON.parse(saveCall?.[1]?.body as string);
    expect(saved.actionType).toBe("DELETE_TASK");
    expect(saved.actionTargetId).toBe("7c8b8024-3daf-4ec7-a99a-ecb2da84aee9");
    expect(saved.assistantContent).toContain("Proposal: Delete task");
  });

  it("resolves a delete target from the user's words when the model leaves targetTitle empty", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: null, task: {} }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ tasks: [] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Complete DSA" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "delete this task complete dsa"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    const saved = JSON.parse(saveCall?.[1]?.body as string);
    expect(saved.actionType).toBe("DELETE_TASK");
    expect(saved.actionTargetId).toBe("7c8b8024-3daf-4ec7-a99a-ecb2da84aee9");
    expect(saved.assistantContent).toContain("Delete task “Complete DSA”");
  });

  it("resolves an update target and fields when the model leaves targetTitle empty", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: null, task: { priority: "URGENT" } }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [] });
      if (url.endsWith("/api/ai/context")) return Response.json({ tasks: [] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Complete DSA" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "Change priority of Complete DSA to urgent"), { params: Promise.resolve({ id: conversationId }) } as never);
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    const saved = JSON.parse(saveCall?.[1]?.body as string);
    expect(saved.actionType).toBe("UPDATE_TASK");
    expect(saved.actionTargetId).toBe("7c8b8024-3daf-4ec7-a99a-ecb2da84aee9");
    expect(saved.actionPayload.changes).toEqual({ priority: "URGENT" });
  });

  it("keeps delete intent when the user replies with only the task title", async () => {
    generateJson.mockResolvedValue(JSON.stringify({ targetTitle: null, task: {} }));
    vi.mocked(fetch).mockImplementation(async (input: URL | RequestInfo) => {
      const url = String(input);
      if (url.endsWith(`/api/ai/conversations/${conversationId}/messages`)) return Response.json({ id: conversationId, messages: [] });
      if (url.endsWith(`/api/ai/conversations/${conversationId}`)) return Response.json({ messages: [
        { role: "USER", content: "delete this task complete dsa" },
        { role: "ASSISTANT", content: "Which task should I delete? Please give me its exact title." },
      ] });
      if (url.endsWith("/api/ai/context")) return Response.json({ tasks: [] });
      if (url.includes("/api/tasks?")) return Response.json({ items: [{ id: "7c8b8024-3daf-4ec7-a99a-ecb2da84aee9", title: "Complete DSA" }] });
      throw new Error(`Unexpected backend request: ${url}`);
    });
    await POST(request({}, "complete dsa"), { params: Promise.resolve({ id: conversationId }) } as never);
    expect(generate).not.toHaveBeenCalled();
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith(`/api/ai/conversations/${conversationId}/messages`));
    const saved = JSON.parse(saveCall?.[1]?.body as string);
    expect(saved.actionType).toBe("DELETE_TASK");
    expect(saved.actionTargetId).toBe("7c8b8024-3daf-4ec7-a99a-ecb2da84aee9");
  });
});
