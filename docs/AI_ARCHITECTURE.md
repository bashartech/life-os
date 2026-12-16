# AI Architecture (Phase 2)

## 1. Goal
Add an AI assistant layer on top of Phase 1 without duplicating core domain data. Phase 1 tables and services remain the source of truth for tasks, goals, milestones, calendar events, reminders, and notifications.

## 2. Module Layout
- Next.js server `src/lib/ai`: provider-neutral `AiChatProvider` boundary and Groq adapter implemented with the OpenAI Agents SDK.
- `backend/com.lifeos.backend.ai.chat`: authenticated conversation/message APIs, ownership checks, proposal decisions, and persistence.
- `backend/com.lifeos.backend.ai.context`: minimal, user-scoped LifeOS context retrieval.
- Remaining backend capability packages: roadmap, prioritization, scheduling, research, memory, tools, and validation placeholders for later slices.

## 3. Current Assistant Flow (P2-S1/S2)
1. The browser posts a message to a same-origin Next.js server route with its session cookie and CSRF header.
2. The server route asks Spring Boot for the owned conversation and the current user's bounded context.
3. The Agents SDK runs one tool-free assistant turn using Groq's OpenAI-compatible Chat Completions endpoint.
4. The route sends the user/assistant pair back to Spring; Spring verifies conversation ownership and persists both messages.
5. In chat, proposals can be approved or dismissed. A clear task-completion request stores the exact task ID in the proposal; approval invokes the existing owner-checked `TaskService.updateStatus` inside the same transaction as recording approval. Other chat proposal decisions are recorded in chat only.
6. Request logs contain model, elapsed time, token counts, optional estimated cost, and a safe error category; prompts, replies, secrets, and user identifiers are excluded.

## 4. Data Model Additions
- `ai_conversations` and `ai_messages` store user-owned chat history and proposal review decisions.
- Step 3 adds user-owned `ai_roadmap_drafts` for structured draft payload/status and the goal ID created on approval. It stores drafts only; canonical goals, milestones, tasks and links stay in Phase 1 tables.
- Later slices may add selective `user_memories`, `research_sessions`/`research_sources`, and optional redacted request metrics.
- No parallel AI-owned task/goal/milestone/calendar tables for real domain records.

## 5. Mapping to Existing Phase 1 Services
- Roadmap approval -> existing goal, milestone, task, and goal-task services/repositories.
- Schedule approval -> `CalendarEventService` and `ReminderService` when requested.
- Research-to-action conversion -> existing goal/task services.
- Prioritization is read-only by default; any applied change uses existing validated services after confirmation.

## 6. Validation and Safety
- Session authentication, CSRF on writes, conversation ownership checks, DTO validation, and user-scoped context queries are enforced.
- No arbitrary SQL and no direct model-driven DB writes.
- The supported `COMPLETE_TASK` proposal mutates core data only after the signed-in owner approves it. The existing `TaskService` validates ownership and status transition; proposal status and task completion are committed together.
- Roadmap model output is parsed and schema-checked in the Next.js server route, then validated and stored as a draft by Spring. Approval locks the owner's draft, validates it again, and creates the real goal, milestones, tasks and links through existing services in one transaction. The model has no write tool.
- Ambiguous task references produce a clarification request and no actionable proposal. Dismissing a proposal never changes core data.
- Provider failures are mapped to safe error messages; logs omit prompts, completions, secrets, and user identifiers.

## 7. Provider and Configuration
- `AiChatProvider` is the vendor-neutral chat interface. `GroqAgentsChatProvider` implements it with `@openai/agents` and `OpenAIProvider({ useResponses: false })`, selecting Chat Completions.
- The adapter rejects unsupported `AI_PROVIDER` values and reads `GROQ_API_KEY`, `GROQ_BASE_URL`, and `AI_MODEL` (falling back to `GROQ_AI_MODEL`) only on the server.
- `backend/.env` is loaded by `@next/env` in the server-only module. Never expose those variables to browser code or commit real credentials. `.env.example` documents the variable names and Groq base URL.
- Context, history, output, timeout, and retry count are bounded. Agent SDK tracing is disabled so Groq credentials are not sent to a separate OpenAI tracing service.
- Usage logs contain capability, model, elapsed time, token counts, optional estimated cost, and safe error category. No durable AI request log table exists yet.
- Redis is deferred because this slice does not need a queue/cache. pgvector and embeddings are deferred until a retrieval feature demonstrates a semantic-search need.
- Structured output, tool calling, per-user rate limiting, and durable request metrics remain later Phase 2 work.

## 8. Roadmap Action Tools (Step 3)
- Read: authenticated `GET /api/ai/context` returns only the current user's bounded open tasks, active goals and milestones, upcoming calendar entries and reminders; `GET /api/ai/roadmaps` returns only that user's drafts.
- Generate: the Next.js server route calls the existing OpenAI Agents SDK/Groq adapter in JSON mode, applies a larger bounded token budget, parses and validates roadmap JSON, and retries one malformed/invalid response; it does not invoke domain writes.
- Draft: authenticated Spring endpoints create, edit and discard roadmap metadata in `ai_roadmap_drafts`.
- Approve/write: authenticated Spring approval calls existing `GoalService` and `TaskService` methods; no model-provided SQL or direct repository write to canonical domain data.
- These are application APIs/services, not model-callable Agents SDK tools. Step 8 remains responsible for a general authenticated tool catalog if we later enable function/tool calling.
- User-supplied experience/background and weekly availability supplement context. Long-term memories are deferred to Step 6. Task dependency references remain draft metadata because Phase 1 has no canonical dependency table/service.
