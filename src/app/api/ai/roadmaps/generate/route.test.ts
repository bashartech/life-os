import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const generate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/groq-agent", () => ({ runLifeOsJsonAgent: generate }));

import { POST } from "./route";

const plan = {
  availableHoursPerWeek: null,
  goal: { title: "Prepare for certification", description: "Study consistently", targetDate: null },
  milestones: [{ title: "Learn the basics", description: null, dueDate: null, tasks: [
    { title: "Review fundamentals", description: null, priority: "HIGH", dueAt: null, estimatedMinutes: 60, dependsOn: [] },
  ] }],
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/ai/roadmaps/generate", {
    method: "POST", headers: { "content-type": "application/json", cookie: "LIFEOS_SESSION=session", "x-xsrf-token": "csrf", ...headers },
    body: JSON.stringify(body),
  }) as NextRequest;
}

describe("AI roadmap generation route", () => {
  beforeEach(() => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    generate.mockReset().mockResolvedValue(JSON.stringify(plan));
    vi.stubGlobal("fetch", vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/ai/context")) return Response.json({ goals: [], tasks: [], calendar: [] });
      if (url.endsWith("/api/ai/roadmaps")) return Response.json({ id: "draft-1", title: plan.goal.title, plan, status: "DRAFT" }, { status: 201 });
      throw new Error(`Unexpected request ${url} ${init?.method || "GET"}`);
    }));
  });

  it("generates and persists only a validated roadmap draft using the signed-in user's context", async () => {
    const response = await POST(request({ objective: "Prepare for certification" }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ id: "draft-1", status: "DRAFT" });
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({
      history: [], context: { goals: [], tasks: [], calendar: [] },
      message: expect.stringContaining("Objective: Prepare for certification"),
    }));
    const saveCall = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith("/api/ai/roadmaps"));
    expect(saveCall).toBeDefined();
    expect(saveCall?.[1]).toMatchObject({ method: "POST", headers: expect.objectContaining({ cookie: "LIFEOS_SESSION=session", "x-xsrf-token": "csrf" }) });
    expect(JSON.parse(String(saveCall?.[1]?.body))).toEqual({ plan });
  });

  it("rejects bad provider output without saving a draft", async () => {
    generate.mockResolvedValue("not json");
    const response = await POST(request({ objective: "Prepare for certification" }));
    expect(response.status).toBe(502);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain("/api/ai/context");
  });

  it("extracts a JSON object from a fenced provider response", async () => {
    generate.mockResolvedValue(`Here is your roadmap:\n\n\`\`\`json\n${JSON.stringify(plan)}\n\`\`\``);
    const response = await POST(request({ objective: "Prepare for certification" }));
    expect(response.status).toBe(201);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("retries once with validation feedback when the first JSON object has the wrong shape", async () => {
    generate.mockResolvedValueOnce(JSON.stringify({ goal: {}, milestones: [] })).mockResolvedValueOnce(JSON.stringify(plan));
    const response = await POST(request({ objective: "Prepare for certification" }));
    expect(response.status).toBe(201);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1][0].message).toContain("failed validation");
  });

  it("retries once when the JSON-mode response cannot be decoded", async () => {
    generate.mockRejectedValueOnce(new Error("invalid JSON output")).mockResolvedValueOnce(JSON.stringify(plan));
    const response = await POST(request({ objective: "Prepare for certification" }));
    expect(response.status).toBe(201);
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("requires the session and CSRF token before loading context", async () => {
    expect((await POST(request({ objective: "Prepare" }, { cookie: "" }))).status).toBe(401);
    expect((await POST(request({ objective: "Prepare" }, { "x-xsrf-token": "" }))).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
});
