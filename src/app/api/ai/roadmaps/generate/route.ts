import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { runLifeOsJsonAgent } from "@/lib/ai/groq-agent";

const requestSchema = z.object({
  objective: z.string().trim().min(3).max(2000), targetDate: z.string().date().nullable().optional(),
  background: z.string().trim().max(1500).nullable().optional(), weeklyHours: z.number().int().min(1).max(168).nullable().optional(),
});
const taskSchema = z.object({
  title: z.string().trim().min(1).max(200), description: z.string().max(5000).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]), dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  estimatedMinutes: z.number().int().min(1).max(1440).nullable().optional(),
  dependsOn: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
});
const planSchema = z.object({
  goal: z.object({ title: z.string().trim().min(1).max(200), description: z.string().max(5000).nullable().optional(), targetDate: z.string().date().nullable().optional() }),
  availableHoursPerWeek: z.number().int().min(1).max(168).nullable().optional(),
  milestones: z.array(z.object({
    title: z.string().trim().min(1).max(200), description: z.string().max(5000).nullable().optional(), dueDate: z.string().date().nullable().optional(),
    tasks: z.array(taskSchema).min(1).max(20),
  })).min(1).max(12),
});

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message, details: [] } }, { status });
}

export async function POST(request: NextRequest) {
  const cookie = request.headers.get("cookie");
  const csrf = request.headers.get("x-xsrf-token");
  if (!cookie) return error(401, "UNAUTHORIZED", "Authentication required.");
  if (!csrf) return error(403, "FORBIDDEN", "CSRF token is required.");

  let input: z.infer<typeof requestSchema>;
  try { input = requestSchema.parse(await request.json()); }
  catch { return error(400, "INVALID_ROADMAP_REQUEST", "Enter a goal or project description and a valid optional target date."); }

  const backend = (process.env.BACKEND_URL || "http://localhost:8080").replace(/\/$/, "");
  try {
    const contextResponse = await fetch(`${backend}/api/ai/context`, { headers: { cookie }, cache: "no-store" });
    if (!contextResponse.ok) return error(contextResponse.status, "CONTEXT_UNAVAILABLE", "Could not load your LifeOS context.");
    const context = await contextResponse.json();
    const prompt = [
      "Generate a practical, structured roadmap for this user objective.",
      `Objective: ${input.objective}`,
      `User-provided target date: ${input.targetDate || "not provided"}`,
      `User background/experience: ${input.background || "not provided"}`,
      `User's available hours per week: ${input.weeklyHours ?? "not provided"}`,
      "Use supplied LifeOS context to avoid conflicts and duplicate existing work. Do not infer commitments or invent a target date. If no target date was supplied, use null for goal, milestone, and task dates unless a date is explicit in the objective. If weekly hours were supplied, estimate minutes for every task.",
      "Return only JSON with this exact shape: {\"goal\":{\"title\":string,\"description\":string|null,\"targetDate\":\"YYYY-MM-DD\"|null},\"milestones\":[{\"title\":string,\"description\":string|null,\"dueDate\":\"YYYY-MM-DD\"|null,\"tasks\":[{\"title\":string,\"description\":string|null,\"priority\":\"LOW|MEDIUM|HIGH|URGENT\",\"dueAt\":ISO-8601|null,\"estimatedMinutes\":integer|null,\"dependsOn\":string[]}]}]}",
      "Create 2-8 milestones and 1-6 actionable tasks per milestone. Keep task titles unique. Each dependsOn entry must be the exact title of an earlier task in this roadmap; use an empty list when none. Follow chronological milestone order and never schedule a task after its milestone.",
    ].join("\n");
    let plan: z.infer<typeof planSchema> | null = null;
    let validationFeedback = "";
    for (let attempt = 0; attempt < 2 && !plan; attempt++) {
      let output: string;
      try {
        output = await runLifeOsJsonAgent({ history: [], context,
          message: attempt === 0 ? prompt : `${prompt}\n\nYour previous response failed validation: ${validationFeedback}. Generate the full roadmap again and correct those issues. Return only the JSON object.` });
      } catch (cause) {
        if (cause instanceof Error && ["AI_NOT_CONFIGURED", "AI_PROVIDER_UNSUPPORTED", "AI_INPUT_TOO_LARGE"].includes(cause.message)) throw cause;
        validationFeedback = "the previous JSON response was incomplete or could not be decoded";
        continue;
      }
      try {
        const candidate = JSON.parse(extractJsonObject(output)) as unknown;
        const parsed = planSchema.safeParse(candidate);
        if (!parsed.success) {
          validationFeedback = parsed.error.issues.slice(0, 8).map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`).join("; ");
          continue;
        }
        const normalized = { ...parsed.data, goal: { ...parsed.data.goal, targetDate: input.targetDate || parsed.data.goal.targetDate || null }, availableHoursPerWeek: input.weeklyHours ?? null };
        validationFeedback = validateRoadmapShape(normalized);
        if (!validationFeedback) plan = normalized;
      } catch {
        validationFeedback = "response must be one valid JSON object matching the requested roadmap structure";
      }
    }
    if (!plan) return error(502, "INVALID_ROADMAP_OUTPUT", "The assistant could not produce a valid roadmap after retrying. Try a shorter objective or try again.");

    const saved = await fetch(`${backend}/api/ai/roadmaps`, {
      method: "POST", headers: { cookie, "x-xsrf-token": csrf, "content-type": "application/json" },
      body: JSON.stringify({ plan }), cache: "no-store",
    });
    if (!saved.ok) {
      const body = await saved.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
      return error(saved.status, body?.error?.code || "ROADMAP_SAVE_FAILED", body?.error?.message || "Could not save the roadmap draft.");
    }
    return NextResponse.json(await saved.json(), { status: 201 });
  } catch (cause) {
    if (cause instanceof Error && ["AI_NOT_CONFIGURED", "AI_PROVIDER_UNSUPPORTED"].includes(cause.message))
      return error(503, "AI_NOT_CONFIGURED", "The assistant is not configured on the server.");
    if (cause instanceof Error && cause.message === "AI_INPUT_TOO_LARGE")
      return error(400, "AI_INPUT_TOO_LARGE", "Your LifeOS context is too large to generate this roadmap. Try a shorter objective.");
    return error(502, "ROADMAP_GENERATION_FAILED", "The roadmap could not be generated right now. Please try again.");
  }
}

function extractJsonObject(output: string) {
  const start = output.indexOf("{");
  if (start < 0) throw new Error("JSON object not found");
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < output.length; index++) {
    const character = output[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') quoted = false;
      continue;
    }
    if (character === '"') quoted = true;
    else if (character === "{") depth++;
    else if (character === "}" && --depth === 0) return output.slice(start, index + 1);
  }
  throw new Error("JSON object was incomplete");
}

function validateRoadmapShape(plan: z.infer<typeof planSchema>) {
  const tasks = plan.milestones.flatMap((milestone) => milestone.tasks);
  if (tasks.length > 60) return "roadmap contains more than 60 tasks";
  const knownTitles = new Set<string>();
  for (const task of tasks) {
    const title = task.title.trim().toLowerCase();
    if (knownTitles.has(title)) return "task titles must be unique";
    if (task.dependsOn.some((dependency) => !knownTitles.has(dependency.trim().toLowerCase())))
      return "each task dependency must refer to an earlier task title";
    knownTitles.add(title);
  }
  return "";
}
