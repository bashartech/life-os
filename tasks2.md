# tasks2.md — Phase 2: Intelligence (AI Personal Assistant)

## Objective
Implement Phase 2 on top of the Phase 1 LifeOS codebase: context-aware AI assistant with conversations, roadmap generation, prioritization, scheduling, memory, and research. All consequential actions require user approval; Spring Boot remains source of truth for auth/business rules/persistence.

## Conventions
- [x] = complete, `[~]` = partial, `[ ]` = pending, `[!]` = blocked
- Keep provider-specific code behind an AI service interface; do not scatter OpenAI calls across features.
- Never access other users' data; never execute arbitrary SQL; never expose secrets/PII in logs.
- **Source of truth:** Phase 1 core tables remain canonical for real domain data (`users`, `categories`, `tasks`, `goals`, `milestones`, `goal_tasks`, `calendar_events`, `reminders`, `notifications`). AI features must reuse these tables/services; do not create parallel AI task/goal/calendar domain tables.
- **Approval gate:** AI outputs are drafts/proposals. No consequential write to core domain tables happens without explicit user confirmation/approval. Backend validates before persisting.

## Conflict Resolutions (Phase 2 spec vs Phase 1)
- Roadmap spec mentions roadmap/milestone structures: store AI roadmap plans as draft metadata tables, but on approval map/create real records in existing `goals`/`milestones`/`tasks`/`goal_tasks` via existing services (no second “real milestone/task” system).
- Chat can propose actions, but mutation-capable actions return proposals/previews and require confirmation before calling existing validated services.
- Prioritization/scheduling are recommendation-first; deterministic backend rules enforce deadlines/conflicts/ownership. AI explanations must reference real IDs.
- Conversation history is not long-term memory; memory is selective, user-managed, and requires confirmation for ambiguous/sensitive items.

## 0. Context Gathering / Planning (required first)
- [x] 0.1 Inspect Phase 1 implementation (auth, users, categories, tasks, goals, calendar, reminders, notifications, tests, schema, APIs, docs).
- [x] 0.2 Create docs/PHASE_2_REQUIREMENTS.md (responsibilities, accessible data, callable tools/actions, approval gates, validation, context retrieval, conversation/memory storage, error handling).
- [x] 0.3 Define AI boundaries in docs/code (no cross-user access, no arbitrary SQL, no unapproved DB mutations/roadmap creation, no invented commitments, no private data in model logs, no duplicate domain models).
- [x] 0.4 Create docs/AI_ARCHITECTURE.md draft (modules, interfaces, data flow, approval/validation points, mapping to existing Phase 1 services).
- [x] 0.5 Add Phase 2 implementation plan/checkpoints in docs/IMPLEMENTATION_PLAN.md or docs/PHASE_2_IMPLEMENTATION_PLAN.md.

## 1. AI Foundation / Infrastructure
- [x] 1.1 Add backend AI module structure (ai/config, providers, chat, prompts, context, roadmap, prioritization, scheduling, research, memory, tools, validation); no duplicate task/goal/calendar domain services.
- [x] 1.2 Define provider-agnostic AI interfaces (chat/structured output/tool-calling/embeddings as needed) and implement adapter using **OpenAI Agents SDK** patterns with **Chat Completions** model flow. Default provider: **Groq** (OpenAI-compatible endpoint), configured via env (GROQ_API_KEY, Groq model).
- [x] 1.2a Wire Groq Chat Completions config: AI_PROVIDER=groq, GROQ_API_KEY, GROQ_BASE_URL=https://api.groq.com/openai/v1, AI_MODEL=<groq-model>; update provider adapter to use chat completions (not Responses API) and document model/key setup.
- [x] 1.3 Add config/env vars for AI provider/model/timeouts/token limits/rate limits/web search provider (.env.example, application.yml), including Groq API key + Groq chat-completions model settings; no secrets committed.
- [x] 1.4 Implement request/response logging with redaction + cost/usage metadata (no raw secrets/PII).
- [x] 1.5 Add validation/error/timeout/retry policies for AI calls (bounded, safe defaults).
- [x] 1.6 Add Redis/pgvector only if justified by feature need; document decision (defer if not needed).

Slice 1 implementation notes: Added a provider-neutral TypeScript AiChatProvider and GroqAgentsChatProvider using the OpenAI Agents SDK with Chat Completions (OpenAIProvider useResponses=false). Server-only config reads GROQ_API_KEY, GROQ_BASE_URL, AI_MODEL (with GROQ_AI_MODEL fallback), timeouts, token/input/output bounds, retry limits, and optional cost rates. SDK tracing is disabled; logs contain usage/latency/model metadata without prompt, completion, credential, or user identifiers. Deferred Redis and pgvector because this slice does not need a queue or semantic retrieval. Verification: npm lint and production build passed, Vitest 12 files/22 tests passed, and Maven 38 tests passed on H2. No live Groq call was made.

## 2. Feature 1 — AI Assistant & Conversation Interface
- [x] 2.1 DB migrations/entities/repos for `ai_conversations` and `ai_messages` (user-owned, timestamps, roles/types).
- [x] 2.2 APIs: `POST /api/ai/conversations`, `GET /api/ai/conversations`, `GET /api/ai/conversations/{id}`, `POST /api/ai/conversations/{id}/messages`.
- [x] 2.3 Conversation service: ownership checks, persistence, title/defaulting, message history load.
- [x] 2.4 Context retrieval for chat (user profile + relevant tasks/goals/calendar/reminders/preferences; permission-checked, minimal).
- [x] 2.5 Chat orchestration: build prompt/context, call AI provider, validate response, persist assistant message; mutation-capable intents return proposal/preview requiring confirmation (no direct core-table writes).
- [x] 2.6 Frontend chat UI (conversation list, thread, composer, loading/error states, reopen history, proposal confirmation actions).
- [x] 2.7 Tests: ownership/access control, persistence, context scoping, provider failure handling (mocked provider), no core-table mutation without confirmation.

Slice 2 implementation notes: Added Flyway migrations V8-V10, authenticated and CSRF-protected conversation APIs, owner-checked history/context, and a server-only Groq chat route. The assistant UI supports chat history, loading/errors, and proposal review. Clear task-completion requests create proposals tied to one matching open task; approval invokes the existing owner-checked TaskService.updateStatus in the same transaction as recording approval. Dismissal and non-task proposals do not mutate core data; ambiguous task references ask for clarification. Verification at the time: frontend route/UI tests, lint and production build passed; full frontend suite 12 files/22 tests passed; the task-completion integration test verified pending before approval and completed after approval. Full backend suite passed 38 tests on H2; no live Groq call was made. Profile preferences are limited to the existing timezone field.

Chat task CRUD extension: added task create/update/delete proposal actions alongside completion. The server extracts structured fields through the Groq/OpenAI Agents SDK JSON path, checks exact owner-scoped task/category matches, rejects duplicate exact task titles, and asks clarification when target or changes are ambiguous. Update/delete intent detection recognizes a task by its title in the signed-in user's current context or a clear follow-up reference in recent chat, even when the user omits the word “task.” If the model misses the target title, the server also searches owner-scoped tasks using the request and recent explicit action, and preserves the pending action while the user answers a clarification. Spring revalidates every action and executes via existing `TaskService` only on explicit approval; partial updates preserve untouched values, and stale target titles require a new review. See `docs/AI_TOOL_DOCUMENTATION.md` for supported fields and limits. Verification: focused frontend route/UI tests pass (18 tests), `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass. Backend integration coverage was added but could not be executed because Maven and `backend/mvnw.cmd` are unavailable in this environment.

## 3. Feature 2 — AI-Powered Roadmap Generation
- [x] 3.1 Define the structured roadmap contract for goals, ordered milestones, task descriptions/priorities/estimates/deadlines, dependency references, and user-supplied target/weekly availability.
- [x] 3.2 Add user-owned `ai_roadmap_drafts` persistence; it stores proposal JSON/status and approved goal reference, not duplicate core goal/task data.
- [x] 3.3 Generate with current-user profile/timezone, active goals and milestones, open tasks, calendar commitments, reminders, and optional user-provided background/available hours.
- [x] 3.4 Validate output schema, task uniqueness, dependency order, milestone/goal/task date consistency, and estimated workload against supplied weekly hours when a target date is provided.
- [x] 3.5 Add authenticated create/list/edit/discard/approve draft APIs; approval creates records through existing goal/task services in one transaction.
- [x] 3.6 Keep all core records unchanged before approval; enforce owner access, prevent duplicate open task titles, and make repeated approval idempotent.
- [x] 3.7 Add the roadmap UI for generation, preview, editing, saving, approval, discard, and errors.
- [~] 3.8 Add frontend and backend tests for schema/output, ownership, approval, rollback/deduplication, and mapping. Frontend tests pass; backend integration tests are written but could not be executed because Maven and a Maven wrapper are unavailable in this environment.

Step 3 implementation notes: The existing OpenAI Agents SDK/Groq adapter runs only in the Next.js server. Its roadmap route reads the authenticated user's `/api/ai/context`, requests structured JSON, validates it, and asks Spring to store a draft. Spring owns draft persistence and all approved goal/milestone/task writes. Tool/API details and read/write boundaries are in `docs/AI_TOOL_DOCUMENTATION.md`. Known limits: long-term memories are not available until Step 6; skills/background and weekly capacity are supplied by the user for this roadmap request. Task dependencies are kept in the roadmap draft because Phase 1 has no canonical dependency relation. Standalone task creation in chat is not part of Step 3; it belongs in the later authenticated tool/action catalog. Verification: frontend full suite 14 files/27 tests, lint, TypeScript check, and production build pass. Backend integration tests are authored but unrun (no Maven executable or wrapper available).

## 4. Feature 3 — AI Task Prioritization
- [ ] 4.1 Define deterministic scoring rules (deadline urgency, priority, dependencies, goal impact, duration/fit) + AI explanation layer.
- [ ] 4.2 Implement prioritization service using real user tasks/calendar availability context.
- [ ] 4.3 API to request ranked recommendations with explanations; recommendations reference existing task IDs only; no silent priority mutation (explicit user action required for any change).
- [ ] 4.4 Frontend prioritized list/recommendation UI (accept/dismiss suggestions; manual apply only).
- [ ] 4.5 Tests: urgent deadlines, equal priorities, completed tasks excluded, no-deadline tasks, no hallucinated task IDs, no silent mutation.

## 5. Feature 4 — Intelligent AI Scheduling
- [ ] 5.1 Build availability/conflict/duration services (deterministic) using tasks, calendar events, working hours, timezone, preferences.
- [ ] 5.2 Define scheduling proposal schema and validation (no overlaps, only free slots, respects durations/deadlines).
- [ ] 5.3 AI scheduling service: AI proposes feasible plan using deterministic constraints/options; backend validates.
- [ ] 5.4 API flow: propose schedule -> preview/conflicts/explanations -> user edits/approves -> save calendar entries/reminders only through existing services.
- [ ] 5.5 Frontend schedule proposal UI (preview, edit, approve/save, unavailable-time explanation).
- [ ] 5.6 Tests: no available time, conflicts, oversized tasks, timezone differences, multiple deadlines, no invented free time, no core-table writes before approval.

## 6. Feature 5 — Contextual Memory
- [ ] 6.1 DB migration/entity/repo for `user_memories` (category, importance, source, status, timestamps, user-owned).
- [ ] 6.2 Memory CRUD APIs + management UI (review/edit/delete).
- [ ] 6.3 Memory extraction/candidate flow from conversations with confirmation for ambiguous/consequential/sensitive items; conversation history != memory.
- [ ] 6.4 Retrieval service for relevant memories by capability/request (filtered by user, status, relevance; bounded).
- [ ] 6.5 Optional semantic memory (embeddings + pgvector) only if justified; otherwise keyword/category/recency retrieval.
- [ ] 6.6 Tests: ownership isolation, retrieval relevance, duplicate/deleted handling, no unnecessary sensitive retention, no auto-save of sensitive memory without confirmation.

## 7. Feature 6 — AI Web Research Assistant
- [ ] 7.1 Select/configure web search provider behind interface; add env/config.
- [ ] 7.2 DB migrations/entities/repos for `research_sessions` and `research_sources`.
- [ ] 7.3 Research service: search, normalize sources (title/url/date/snippet), generate structured summary with citations.
- [ ] 7.4 Enforce source-backed claims; handle no-results/provider errors gracefully.
- [ ] 7.5 APIs/UI to run research, view sources/summary, save/reopen sessions, and convert approved findings into existing `goals`/`tasks` via existing services after confirmation.
- [ ] 7.6 Tests: provider errors, no results, duplicate sources, invalid URLs, unsupported-claim guardrails (mocked).

## 8. AI Context Management / Tooling
- [ ] 8.1 Build context assembly service producing structured per-capability context objects (chat/roadmap/prioritization/scheduling/progress/research).
- [ ] 8.2 Define backend tool/function catalog with authz + input validation + audit logging (read tools default; mutation tools approval-gated and call existing validated services, no direct SQL).
- [ ] 8.3 Ensure tool calls never bypass business rules/ownership checks.
- [ ] 8.4 Add token/context budgeting and truncation strategy (relevant data only).

## 9. Security, Reliability, Observability
- [ ] 9.1 User-level authz on every AI endpoint/conversation/memory/research/roadmap record.
- [ ] 9.2 Rate limiting and abuse controls for AI endpoints.
- [ ] 9.3 Redact sensitive data in prompts/logs; secure config handling.
- [ ] 9.4 Persist AI request logs/metrics (latency, model, tokens/cost estimate, status, tool usage) safely.
- [ ] 9.5 Standardized error responses for provider timeout/invalid output/tool failure.

## 10. Testing / Evaluation / Verification
- [ ] 10.1 Unit tests for validators, scoring, availability/conflict, context selection, memory filtering.
- [ ] 10.2 Integration tests (MockMvc + test DB) for all AI APIs, ownership, approval gates, persistence.
- [ ] 10.3 Mocked-provider end-to-end flows for roadmap/prioritization/scheduling/memory/research.
- [ ] 10.4 Controlled live-provider smoke test (configured API key) with redacted logs; document results.
- [ ] 10.5 Create evaluation dataset and measurable criteria (schema validity, deadline consistency, schedule feasibility, task reference accuracy, source attribution, context relevance).
- [ ] 10.6 Run `mvn test`, frontend lint/build/tests; fix regressions.

## 11. Documentation / Completion
- [ ] 11.1 `docs/PHASE_2_COMPLETION_REPORT.md`
- [ ] 11.2 `docs/PHASE_2_TEST_REPORT.md`
- [ ] 11.3 `docs/AI_ARCHITECTURE.md` (final)
- [ ] 11.4 `docs/AI_PROMPTS.md`
- [ ] 11.5 `docs/AI_TOOL_DOCUMENTATION.md`
- [ ] 11.6 `docs/AI_EVALUATION_REPORT.md`
- [ ] 11.7 Update `tasks2.md` with evidence/notes and known limitations/costs/security findings.




