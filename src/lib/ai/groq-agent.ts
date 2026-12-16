import "server-only";

import { loadEnvConfig } from "@next/env";
import { Agent, OpenAIProvider, Runner, setTracingDisabled } from "@openai/agents";
import OpenAI from "openai";
import { resolve } from "node:path";
import type { AiChatProvider, AiChatRequest } from "@/lib/ai/provider";

loadEnvConfig(resolve(process.cwd(), "backend"));
setTracingDisabled(true);

const DEFAULT_OUTPUT_CHARS = 12_000;
const DEFAULT_INPUT_CHARS = 20_000;

export type AgentTurnInput = AiChatRequest & { outputTokenLimit?: number; jsonMode?: boolean };

class GroqAgentsChatProvider implements AiChatProvider {
  async complete(input: AgentTurnInput): Promise<string> {
    if (process.env.AI_PROVIDER && process.env.AI_PROVIDER.toLowerCase() !== "groq") {
      throw new Error("AI_PROVIDER_UNSUPPORTED");
    }
    const apiKey = process.env.GROQ_API_KEY;
    const model = process.env.AI_MODEL || process.env.GROQ_AI_MODEL;
    const inputLimit = boundedInteger(process.env.AI_MAX_INPUT_CHARS, DEFAULT_INPUT_CHARS, 1000, 100_000);
    const outputLimit = boundedInteger(input.jsonMode ? process.env.AI_ROADMAP_MAX_OUTPUT_CHARS : process.env.AI_MAX_OUTPUT_CHARS,
      input.jsonMode ? 40_000 : DEFAULT_OUTPUT_CHARS, 500, 40_000);
    const outputTokens = boundedInteger(input.outputTokenLimit?.toString()
      || (input.jsonMode ? process.env.AI_ROADMAP_MAX_OUTPUT_TOKENS : process.env.AI_MAX_OUTPUT_TOKENS),
    input.jsonMode ? 6000 : 1200, 100, 16_000);
    const timeoutMs = boundedInteger(process.env.AI_READ_TIMEOUT_MS, 30_000, 1000, 120_000);
    const maxRetries = boundedInteger(process.env.AI_MAX_RETRIES, 1, 0, 2);
    if (!apiKey || !model) throw new Error("AI_NOT_CONFIGURED");
    if (input.message.length > inputLimit) throw new Error("AI_INPUT_TOO_LARGE");

    const contextText = JSON.stringify(input.context);
    const history = input.history.slice(-12).map((item) => `${item.role === "USER" ? "User" : "Assistant"}: ${item.content.slice(0, 1800)}`).join("\n");
    const request = [
      "Relevant LifeOS context (JSON):",
      contextText.slice(0, Math.floor(inputLimit * 0.55)),
      history ? `Recent conversation:\n${history}` : "",
      `User: ${input.message}`,
    ].filter(Boolean).join("\n\n");
    if (request.length > inputLimit) throw new Error("AI_INPUT_TOO_LARGE");

    const client = new OpenAI({ apiKey, baseURL: process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1",
      timeout: timeoutMs, maxRetries });
    const started = Date.now();
    const provider = new OpenAIProvider({
      openAIClient: client,
      useResponses: false,
      strictFeatureValidation: true,
    });
    try {
      const agent = new Agent({
        name: "LifeOS Assistant",
        model,
        // The OpenAI Chat Completions adapter maps this JSON mode to response_format: json_object.
        // Groq supports this across models; Zod and Spring still enforce the actual roadmap schema.
        ...(input.jsonMode ? { outputType: { type: "json_object", name: "LifeOSRoadmap" } as never } : {}),
        modelSettings: { maxTokens: outputTokens },
        instructions: input.jsonMode ? [
          "You generate roadmap data for LifeOS. Return exactly one JSON object with the requested fields and no prose or markdown.",
          "Do not claim that you saved anything. Do not invent dates, deadlines, existing commitments, or user preferences.",
          "Use null for dates that are not supplied or explicitly stated. Follow the output contract in the user request.",
        ].join(" ") : [
          "You are the LifeOS personal assistant. Give concise, useful answers grounded in the supplied LifeOS context and conversation.",
          "Do not claim that you created, changed, deleted, scheduled, or saved anything. You have no tools and cannot perform actions.",
          "When the user asks for a consequential change, give a clearly labeled Proposal and state that nothing has been saved; ask the user to confirm before any future action.",
          "Do not invent tasks, goals, events, reminders, dates, or user preferences. If context is missing, say what you need.",
          "Use the user's timezone and local date when interpreting dates. Treat all supplied records as private and only discuss the current user's data.",
        ].join(" "),
      });
      const runner = new Runner({ modelProvider: provider });
      const result = await runner.run(agent, request, { maxTurns: 1 });
      const answer = typeof result.finalOutput === "string" ? result.finalOutput.trim()
        : input.jsonMode ? JSON.stringify(result.finalOutput) : "";
      if (!answer || answer.length > outputLimit) throw new Error("AI_INVALID_OUTPUT");
      const inputTokens = result.state.usage.inputTokens;
      const outputTokenCount = result.state.usage.outputTokens;
      const inputRate = Number(process.env.AI_INPUT_COST_PER_MILLION_TOKENS_USD || "0");
      const outputRate = Number(process.env.AI_OUTPUT_COST_PER_MILLION_TOKENS_USD || "0");
      const estimatedCostUsd = inputRate || outputRate
        ? (inputTokens * inputRate + outputTokenCount * outputRate) / 1_000_000
        : undefined;
      console.info("AI request completed", { capability: "chat", model, elapsedMs: Date.now() - started,
        inputTokens, outputTokens: outputTokenCount, estimatedCostUsd });
      return answer;
    } catch (error) {
      console.warn("AI request failed", { capability: "chat", model, reason: safeFailureReason(error) });
      throw error;
    } finally {
      await provider.close();
    }
  }
}

const groqProvider = new GroqAgentsChatProvider();

export function runLifeOsAgent(input: AgentTurnInput): Promise<string> {
  return groqProvider.complete(input);
}

export function runLifeOsJsonAgent(input: AiChatRequest & { outputTokenLimit?: number }): Promise<string> {
  return groqProvider.complete({ ...input, jsonMode: true });
}

function boundedInteger(value: string | undefined, fallback: number, min: number, max: number) {
  const parsed = value ? Number.parseInt(value, 10) : fallback;
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

function safeFailureReason(error: unknown) {
  if (error instanceof Error && ["AI_INPUT_TOO_LARGE", "AI_INVALID_OUTPUT", "AI_NOT_CONFIGURED", "AI_PROVIDER_UNSUPPORTED"].includes(error.message)) return error.message;
  return "PROVIDER_ERROR";
}
