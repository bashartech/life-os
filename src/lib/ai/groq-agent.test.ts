import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  agentOptions: undefined as unknown,
  providerOptions: undefined as unknown,
  clientOptions: undefined as unknown,
  run: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@openai/agents", () => ({
  Agent: class { constructor(options: unknown) { mocks.agentOptions = options; } },
  OpenAIProvider: class { constructor(options: unknown) { mocks.providerOptions = options; } async close() {} },
  Runner: class { async run() { return mocks.run(); } },
  setTracingDisabled: vi.fn(),
}));
vi.mock("openai", () => ({
  default: class { constructor(options: unknown) { mocks.clientOptions = options; } },
}));

import { runLifeOsAgent } from "@/lib/ai/groq-agent";

describe("Groq Agents SDK adapter", () => {
  beforeEach(() => {
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("GROQ_AI_MODEL", "test-model");
    vi.stubEnv("AI_MODEL", "");
    vi.stubEnv("GROQ_BASE_URL", "https://api.groq.com/openai/v1");
    mocks.run.mockReset().mockResolvedValue({ finalOutput: "Here is a suggestion.", state: { usage: { inputTokens: 3, outputTokens: 4 } } });
  });

  it("uses the configured Groq model through Agents SDK Chat Completions", async () => {
    await expect(runLifeOsAgent({ history: [], message: "What should I do?", context: { tasks: [] } }))
      .resolves.toBe("Here is a suggestion.");
    expect(mocks.providerOptions).toMatchObject({ useResponses: false, strictFeatureValidation: true });
    expect(mocks.clientOptions).toMatchObject({ apiKey: "test-groq-key", baseURL: "https://api.groq.com/openai/v1" });
    expect(mocks.agentOptions).toMatchObject({ name: "LifeOS Assistant", model: "test-model" });
  });

  it("rejects over-budget context before making a provider call", async () => {
    vi.stubEnv("AI_MAX_INPUT_CHARS", "1000");
    await expect(runLifeOsAgent({ history: [], message: "x".repeat(1200), context: {} }))
      .rejects.toThrow("AI_INPUT_TOO_LARGE");
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it("keeps provider failure details out of logs", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.run.mockRejectedValue(new Error("provider rejected API key test-groq-key"));
    await expect(runLifeOsAgent({ history: [], message: "Hello", context: {} })).rejects.toThrow();
    expect(warn).toHaveBeenCalledWith("AI request failed", { capability: "chat", model: "test-model", reason: "PROVIDER_ERROR" });
    warn.mockRestore();
  });
});
