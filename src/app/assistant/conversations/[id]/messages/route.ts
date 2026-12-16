import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { runLifeOsAgent, runLifeOsJsonAgent } from "@/lib/ai/groq-agent";

const messageSchema = z.object({ content: z.string().trim().min(1).max(6000) });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const taskMutationSchema = z.object({
  targetTitle: z.string().trim().max(200).nullable().optional(),
  task: z.object({
    title: z.string().trim().min(1).max(200).nullable().optional(),
    description: z.string().max(5000).nullable().optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).nullable().optional(),
    dueAt: z.union([z.string().date(), z.string().datetime({ offset: true })]).nullable().optional(),
    estimatedMinutes: z.number().int().min(1).max(1440).nullable().optional(),
    categoryName: z.string().trim().max(100).nullable().optional(),
    status: z.enum(["PENDING", "IN_PROGRESS"]).nullable().optional(),
  }).default({}),
});

function backendUrl(path: string) {
  return `${(process.env.BACKEND_URL || "http://localhost:8080").replace(/\/$/, "")}${path}`;
}

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message, details: [] } }, { status });
}

export async function POST(request: NextRequest, context: RouteContext<"/assistant/conversations/[id]/messages">) {
  const { id } = await context.params;
  if (!UUID.test(id)) return errorResponse(400, "INVALID_CONVERSATION_ID", "Conversation ID is invalid.");

  const sessionCookie = request.headers.get("cookie");
  const csrfToken = request.headers.get("x-xsrf-token");
  if (!sessionCookie) return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  if (!csrfToken) return errorResponse(403, "FORBIDDEN", "CSRF token is required.");

  let parsed: z.infer<typeof messageSchema>;
  try {
    parsed = messageSchema.parse(await request.json());
  } catch {
    return errorResponse(400, "INVALID_MESSAGE", "Enter a message up to 6000 characters.");
  }

  const headers = { cookie: sessionCookie };
  try {
    const [conversationResponse, contextResponse] = await Promise.all([
      fetch(backendUrl(`/api/ai/conversations/${id}`), { headers, cache: "no-store" }),
      fetch(backendUrl("/api/ai/context"), { headers, cache: "no-store" }),
    ]);
    if (!conversationResponse.ok) return relayError(conversationResponse);
    if (!contextResponse.ok) return relayError(contextResponse);

    const conversation = await conversationResponse.json() as {
      messages: { role: "USER" | "ASSISTANT"; content: string }[];
    };
    const lifeosContext = await contextResponse.json() as { tasks?: { id: string; title: string; status: string }[] };
    const mutationIntent = taskMutationIntent(parsed.content, conversation.messages, lifeosContext.tasks || [])
      || pendingTaskMutationIntent(conversation.messages);
    const taskMutation = mutationIntent
      ? await createTaskAction(mutationIntent, parsed.content, conversation.messages, lifeosContext, headers)
      : null;
    const completionTask = !taskMutation && isTaskCompletionRequest(parsed.content)
      ? resolveTaskCompletionTarget(parsed.content, conversation.messages, lifeosContext.tasks || [])
      : null;
    const action = completionTask ? { actionType: "COMPLETE_TASK", actionTargetId: completionTask.id } : null;
    const assistantContent = taskMutation
      ? taskMutation.assistantContent
      : isTaskCompletionRequest(parsed.content)
        ? completionTask
          ? `Proposal: Mark “${completionTask.title}” as completed? Approving this will update that task's status to completed.`
          : "I can mark a task complete, but I could not identify one specific open task. Please tell me its exact title so I can prepare the right proposal."
      : await runLifeOsAgent({
        history: conversation.messages.map(({ role, content }) => ({ role, content })),
        message: parsed.content,
        context: lifeosContext,
      });

    const saved = await fetch(backendUrl(`/api/ai/conversations/${id}/messages`), {
      method: "POST",
      headers: { ...headers, "content-type": "application/json", "x-xsrf-token": csrfToken },
      body: JSON.stringify({ content: parsed.content, assistantContent, ...(action || taskMutation?.action || {}) }),
      cache: "no-store",
    });
    if (!saved.ok) return relayError(saved);
    return NextResponse.json(await saved.json());
  } catch (error) {
    if (error instanceof Error && ["AI_NOT_CONFIGURED", "AI_PROVIDER_UNSUPPORTED"].includes(error.message)) {
      return errorResponse(503, "AI_NOT_CONFIGURED", "The assistant is not configured on the server.");
    }
    if (error instanceof Error && error.message === "AI_INPUT_TOO_LARGE") {
      return errorResponse(400, "AI_INPUT_TOO_LARGE", "This conversation has too much context. Start a new chat or shorten the message.");
    }
    if (error instanceof Error && ["TASK_SEARCH_FAILED", "CATEGORY_LOOKUP_FAILED"].includes(error.message))
      return errorResponse(502, "TASK_LOOKUP_FAILED", "I couldn't verify the task or category details. Please try again.");
    return errorResponse(502, "AI_PROVIDER_UNAVAILABLE", "The assistant could not respond right now. Please try again.");
  }
}

type TaskMutationIntent = "CREATE_TASK" | "UPDATE_TASK" | "DELETE_TASK";
type TaskMutationDraft = z.infer<typeof taskMutationSchema>;
type OwnedTask = { id: string; title: string; description: string | null; priority: string; status: string; dueAt: string | null; estimatedMinutes: number | null; categoryId: string | null; categoryName: string | null };

function taskMutationIntent(
  message: string,
  history: { role: "USER" | "ASSISTANT"; content: string }[],
  tasks: { id?: string; title: string }[],
): TaskMutationIntent | null {
  const text = message.toLowerCase();
  if (/^\s*how\s+(do|can|to)\b/.test(text)) return null;
  const hasTask = /\b(task|todo|to-do)\b/.test(text);
  const normalizedMessage = normalizeText(message);
  const namesKnownTask = tasks.some(({ title }) => {
    const normalizedTitle = normalizeText(title);
    return normalizedTitle.length >= 3 && normalizedMessage.includes(normalizedTitle);
  });
  const namesTaskField = /\b(priority|due date|deadline|description|estimated time|estimate|category|task title)\b/.test(text);
  const recentTaskContext = history.slice(-8).some(({ content }) => {
    const normalizedContent = normalizeText(content);
    return /\b(task|todo|to-do)\b/i.test(content) || tasks.some(({ title }) => {
      const normalizedTitle = normalizeText(title);
      return normalizedTitle.length >= 3 && normalizedContent.includes(normalizedTitle);
    });
  });
  const refersToRecentTask = /\b(it|that|this one|that one|the same one)\b/.test(text) && recentTaskContext;
  if (!(hasTask || namesKnownTask || refersToRecentTask || namesTaskField)) return null;
  if (/\b(delete|deleted|remove|removed)\b/.test(text)) return "DELETE_TASK";
  if (/\b(update|edit|change|rename|reschedule|move|adjust|set)\b/.test(text)) return "UPDATE_TASK";
  if (/\b(create|add|make)\b/.test(text) || /\bnew\s+(task|todo|to-do)\b/.test(text)) return "CREATE_TASK";
  return null;
}

async function createTaskAction(
  intent: TaskMutationIntent,
  message: string,
  history: { role: "USER" | "ASSISTANT"; content: string }[],
  context: { profile?: { timezone?: string; today?: string }; [key: string]: unknown },
  headers: { cookie: string },
) {
  const timezone = context.profile?.timezone || "UTC";
  const mentionedTargetTitle = intent === "CREATE_TASK" ? null
    : await resolveMentionedTaskTitle(intent, message, history, headers, context.tasks as { id: string; title: string }[] | undefined);
  const prompt = [
    `Extract a ${intent} task request as one JSON object. Never perform an action; this is only for a user-reviewable proposal.`,
    `Current user date/timezone: ${context.profile?.today || "unknown"} / ${timezone}.`,
    "Return {targetTitle:string|null,task:{title?:string|null,description?:string|null,priority?:LOW|MEDIUM|HIGH|URGENT|null,dueAt?:ISO-8601-with-offset|YYYY-MM-DD|null,estimatedMinutes?:integer|null,categoryName?:string|null,status?:PENDING|IN_PROGRESS|null}}.",
    "For CREATE_TASK, task.title is required. Only include fields explicitly supplied by the user; use null for an explicitly cleared value and omit unchanged fields. New tasks default to MEDIUM priority and PENDING status. For date-only deadlines, return YYYY-MM-DD; the app will show the explicit end-of-day default in the proposal. For UPDATE_TASK and DELETE_TASK, targetTitle must be the exact existing task title; never invent task IDs or titles. For UPDATE_TASK, include only fields to change. If the target or requested change is unclear, set targetTitle to null or return an empty task object so the app can ask a clarification question.",
    `User request: ${message}`,
  ].join("\n");
  const prior = history.slice(-8).map(({ role, content }) => `${role}: ${content}`).join("\n");
  const output = await runLifeOsJsonAgent({ history: [], message: prior ? `${prompt}\n\nRecent conversation for clarification only:\n${prior}` : prompt, context });
  let draft: TaskMutationDraft;
  try { draft = taskMutationSchema.parse(JSON.parse(extractJsonObject(output))); }
  catch { return { assistantContent: "I could not clearly read the task details. Please restate the task and the change you want." }; }
  if (mentionedTargetTitle) draft.targetTitle = mentionedTargetTitle;

  if (intent === "CREATE_TASK") {
    const title = draft.task.title?.trim();
    if (!title) return { assistantContent: "What title should I use for the new task?" };
    if (draft.task.status && draft.task.status !== "PENDING")
      return { assistantContent: "New tasks start as pending. Should I prepare this task as pending?" };
    const existing = (await searchTasks(title, headers)).filter((task) => normalizeText(task.title) === normalizeText(title));
    if (existing.length) return { assistantContent: `A task titled “${title}” already exists. I did not create a duplicate. If you meant that task, ask me to update it instead.` };
    const categoryId = draft.task.categoryName ? await resolveCategory(draft.task.categoryName, headers) : null;
    if (draft.task.categoryName && categoryId === undefined)
      return { assistantContent: `I couldn't resolve exactly one category named “${draft.task.categoryName}”. Please choose one existing category or leave the task uncategorized.` };
    const dateOnlyDeadline = Boolean(draft.task.dueAt && /^\d{4}-\d{2}-\d{2}$/.test(draft.task.dueAt));
    const dueAt = normalizeDueAt(draft.task.dueAt, timezone);
    const taskPayload = {
      title, description: draft.task.description ?? null, priority: draft.task.priority || "MEDIUM", status: "PENDING",
      dueAt, estimatedMinutes: draft.task.estimatedMinutes ?? null, categoryId: categoryId ?? null,
    };
    const detail = taskSummary(taskPayload, timezone, dateOnlyDeadline);
    return {
      assistantContent: `Proposal: Create task “${title}”${detail ? ` with ${detail}` : ""}. Approving will add it to your task list.`,
      action: { actionType: "CREATE_TASK", actionPayload: taskPayload },
    };
  }

  const targetTitle = draft.targetTitle?.trim();
  if (!targetTitle) return { assistantContent: `Which task should I ${intent === "DELETE_TASK" ? "delete" : "update"}? Please give me its exact title.` };
  const matches = await searchTasks(targetTitle, headers);
  const exact = matches.filter((task) => normalizeText(task.title) === normalizeText(targetTitle));
  if (exact.length !== 1) {
    if (exact.length > 1) return { assistantContent: `I found more than one task titled “${targetTitle}”. Which one do you mean? Add its due date or priority so I can tell them apart.` };
    const choices = matches.slice(0, 5).map((task) => `“${task.title}”`).join(", ");
    return { assistantContent: choices
      ? `I couldn't find an exact task titled “${targetTitle}”. Did you mean ${choices}?`
      : `I couldn't find an existing task titled “${targetTitle}”. Check the title and try again.` };
  }
  const target = exact[0];
  if (intent === "DELETE_TASK") {
    return {
      assistantContent: `Proposal: Delete task “${target.title}”? Approving will remove this task. If it is a recurring series task, LifeOS will apply its existing series-cancellation rules.`,
      action: { actionType: "DELETE_TASK", actionTargetId: target.id, actionPayload: { expectedTitle: target.title } },
    };
  }

  const changes = normalizeTaskChanges(draft.task, timezone);
  if (!Object.keys(changes).length) return { assistantContent: `What should I change on “${target.title}” (for example, its title, priority, due date, or description)?` };
  if (typeof changes.title === "string") {
    const titleMatches = (await searchTasks(changes.title, headers)).filter((task) => normalizeText(task.title) === normalizeText(changes.title as string));
    if (titleMatches.some((task) => task.id !== target.id))
      return { assistantContent: `Another task already uses the title “${changes.title}”. Choose a different title before I prepare the update.` };
  }
  if (Object.hasOwn(changes, "categoryName")) {
    const categoryName = changes.categoryName as string | null;
    if (categoryName) {
      const categoryId = await resolveCategory(categoryName, headers);
      if (categoryId === undefined) return { assistantContent: `I couldn't resolve exactly one category named “${categoryName}”. Choose one existing category or ask me to remove the category.` };
      changes.categoryId = categoryId;
    } else changes.categoryId = null;
    delete changes.categoryName;
  }
  const differences = Object.entries(changes).map(([field, value]) => `${fieldLabel(field)}: ${formatValue(value, timezone)}`).join("; ");
  return {
    assistantContent: `Proposal: Update “${target.title}” — ${differences}. Approving will save these changes to that task.`,
    action: { actionType: "UPDATE_TASK", actionTargetId: target.id, actionPayload: { expectedTitle: target.title, changes } },
  };
}

function pendingTaskMutationIntent(history: { role: "USER" | "ASSISTANT"; content: string }[]): TaskMutationIntent | null {
  const latestAssistant = history.filter((item) => item.role === "ASSISTANT").at(-1)?.content.toLowerCase() || "";
  if (/which task should i (delete|remove)/.test(latestAssistant)) return "DELETE_TASK";
  if (/which task should i (update|edit|change)/.test(latestAssistant) || /what should i change on/.test(latestAssistant)) return "UPDATE_TASK";
  if (/what title should i use for the new task/.test(latestAssistant)) return "CREATE_TASK";
  return null;
}

async function resolveMentionedTaskTitle(
  intent: TaskMutationIntent,
  message: string,
  history: { role: "USER" | "ASSISTANT"; content: string }[],
  headers: { cookie: string },
  knownTasks: { id: string; title: string }[] = [],
): Promise<string | null> {
  const normalizedMessage = normalizeText(message);
  const knownMatches = knownTasks.filter(({ title }) => {
    const normalizedTitle = normalizeText(title);
    return normalizedTitle.length >= 3 && normalizedMessage.includes(normalizedTitle);
  });
  if (knownMatches.length === 1) return knownMatches[0].title;

  const actionVerb = intent === "DELETE_TASK" ? "delete|deleted|remove|removed" : "update|edit|change|rename|reschedule|move|adjust|set";
  const priorRequest = history.filter((item) => item.role === "USER").slice(-8).reverse()
    .find((item) => new RegExp(`\\b(${actionVerb})\\b`, "i").test(item.content));
  const priorRequests = priorRequest ? [priorRequest.content] : [];
  const candidates = [message, ...priorRequests]
    .flatMap(taskTitleSearchPhrases)
    .filter((value, index, all) => all.findIndex((candidate) => normalizeText(candidate) === normalizeText(value)) === index);
  for (const candidate of candidates) {
    const exact = (await searchTasks(candidate, headers))
      .filter((task) => normalizeText(task.title) === normalizeText(candidate));
    if (exact.length === 1) return exact[0].title;
  }
  return null;
}

function taskTitleSearchPhrases(message: string): string[] {
  const normalized = normalizeText(message);
  const withoutCommandWords = normalized
    .replace(/\b(i told you to|i asked you to|please|which i mentioned above|which i mention above|i mentioned above|i mention above)\b/g, " ")
    .replace(/\b(delete|deleted|remove|removed|update|edit|change|rename|reschedule|move|adjust|set|task|todo|to do|this|that|the|a|an|my|named|called|above|before|it)\b/g, " ")
    .replace(/\s+/g, " ").trim();
  const withoutChangeDetails = withoutCommandWords
    .replace(/\b(priority|due|date|deadline|description|title|category|estimated|estimate|minutes|status|to|from|of|for|on|as|high|medium|low|urgent|pending|today|tomorrow|yesterday|in progress)\b/g, " ")
    .replace(/\s+/g, " ").trim();
  return [withoutCommandWords, withoutChangeDetails].filter((value, index, all) =>
    value.length >= 3 && all.indexOf(value) === index);
}

function extractJsonObject(output: string) {
  const start = output.indexOf("{");
  if (start < 0) throw new Error("Missing JSON object");
  let depth = 0; let quoted = false; let escaped = false;
  for (let index = start; index < output.length; index++) {
    const char = output[index];
    if (quoted) { if (escaped) escaped = false; else if (char === "\\") escaped = true; else if (char === '"') quoted = false; continue; }
    if (char === '"') quoted = true;
    else if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return output.slice(start, index + 1);
  }
  throw new Error("Incomplete JSON object");
}

async function searchTasks(title: string, headers: { cookie: string }): Promise<OwnedTask[]> {
  const query = new URLSearchParams({ search: title, page: "0", size: "100", sort: "title", direction: "asc" });
  const response = await fetch(backendUrl(`/api/tasks?${query}`), { headers, cache: "no-store" });
  if (!response.ok) throw new Error("TASK_SEARCH_FAILED");
  const result = await response.json() as { items?: OwnedTask[] };
  return result.items || [];
}

async function resolveCategory(name: string, headers: { cookie: string }): Promise<string | null | undefined> {
  const response = await fetch(backendUrl("/api/categories"), { headers, cache: "no-store" });
  if (!response.ok) throw new Error("CATEGORY_LOOKUP_FAILED");
  const categories = await response.json() as { id: string; name: string }[];
  return categories.find((category) => normalizeText(category.name) === normalizeText(name))?.id;
}

function normalizeDueAt(value: string | null | undefined, timezone: string): string | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(value).toISOString();
  return localDateTimeToIso(value, "23:59", timezone);
}

function localDateTimeToIso(date: string, time: string, timezone: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(localAsUtc)).reduce<Record<string, string>>((result, part) => { result[part.type] = part.value; return result; }, {});
  const renderedAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  return new Date(localAsUtc - (renderedAsUtc - localAsUtc)).toISOString();
}

function normalizeTaskChanges(task: TaskMutationDraft["task"], timezone: string) {
  const changes: Record<string, unknown> = {};
  for (const key of ["title", "description", "priority", "estimatedMinutes", "categoryName", "status"] as const)
    if (Object.hasOwn(task, key)) changes[key] = task[key];
  if (Object.hasOwn(task, "dueAt")) changes.dueAt = task.dueAt ? normalizeDueAt(task.dueAt, timezone) : null;
  return changes;
}

function taskSummary(task: { description: string | null; priority: string; dueAt: string | null; estimatedMinutes: number | null; categoryId: string | null }, timezone: string, dateOnlyDeadline = false) {
  const details = [`${task.priority.toLowerCase()} priority`];
  if (task.description) details.push(`description: ${task.description}`);
  if (task.dueAt) details.push(`due ${new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: dateOnlyDeadline ? undefined : "short", timeZone: timezone }).format(new Date(task.dueAt))}${dateOnlyDeadline ? " (end of day)" : ""}`);
  if (task.estimatedMinutes) details.push(`${task.estimatedMinutes} minutes estimated`);
  if (task.categoryId) details.push("in the selected category");
  return details.join(", ");
}

function fieldLabel(field: string) { return ({ title: "title", description: "description", priority: "priority", dueAt: "due date", estimatedMinutes: "estimated time", categoryName: "category", categoryId: "category", status: "status" } as Record<string, string>)[field] || field; }
function formatValue(value: unknown, timezone: string) {
  if (value === null) return "remove";
  if (typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value)) return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(new Date(value));
  if (typeof value === "string") return value;
  return String(value);
}

function isTaskCompletionRequest(message: string) {
  const text = message.toLowerCase();
  // Task titles and descriptions can contain words like "complete". A create/add
  // instruction takes precedence so those words are not mistaken for a status change.
  if (/\b(create|add|schedule)\b.{0,80}\b(task|todo)\b/.test(text)) return false;
  return /\b(mark|set|make|change|complete|completed|finish|finished)\b/.test(text)
    && /\b(complete|completed|done|finish|finished)\b/.test(text);
}

function resolveTaskCompletionTarget(
  message: string,
  history: { role: "USER" | "ASSISTANT"; content: string }[],
  tasks: { id: string; title: string; status: string }[],
) {
  const openTasks = tasks.filter((task) => task.status === "PENDING" || task.status === "IN_PROGRESS");
  const currentText = normalizeText(message);
  const namedInCurrentMessage = openTasks.filter((task) => {
    const title = normalizeText(task.title);
    return title.length >= 3 && currentText.includes(title);
  });
  if (namedInCurrentMessage.length) return mostSpecificMatch(namedInCurrentMessage);

  const latestAssistant = history.filter((item) => item.role === "ASSISTANT").at(-1)?.content;
  if (latestAssistant) {
    const namedInLastReply = tasksNamedInText(latestAssistant, openTasks);
    if (namedInLastReply.length === 1) return namedInLastReply[0];
    if (namedInLastReply.length > 1) return null;
  }

  const recentText = history.slice(-8).map((item) => item.content).map(normalizeText).join(" ");
  const namedInHistory = openTasks.filter((task) => recentText.includes(normalizeText(task.title)) && normalizeText(task.title).length >= 3);
  if (namedInHistory.length === 1) return namedInHistory[0];
  return openTasks.length === 1 ? openTasks[0] : null;
}

function tasksNamedInText(text: string, tasks: { id: string; title: string; status: string }[]) {
  const normalized = normalizeText(text);
  return tasks.filter((task) => {
    const title = normalizeText(task.title);
    return title.length >= 3 && normalized.includes(title);
  });
}

function mostSpecificMatch<T extends { title: string }>(matches: T[]) {
  const ordered = [...matches].sort((left, right) => normalizeText(right.title).length - normalizeText(left.title).length);
  if (ordered.length > 1 && normalizeText(ordered[0].title).length === normalizeText(ordered[1].title).length) return null;
  return ordered[0];
}

function normalizeText(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

async function relayError(response: Response) {
  const body = await response.json().catch(() => null) as { error?: { code?: string; message?: string; details?: string[] } } | null;
  const status = response.status;
  const code = body?.error?.code || (status === 401 ? "UNAUTHORIZED" : status === 403 ? "FORBIDDEN" : "REQUEST_FAILED");
  const message = body?.error?.message || "The request could not be completed.";
  return NextResponse.json({ error: { code, message, details: body?.error?.details || [] } }, { status });
}
