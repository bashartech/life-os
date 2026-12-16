# PHASE 2 REQUIREMENTS — LifeOS AI Personal Assistant

## 1. Purpose
Phase 2 adds an AI assistant to the completed Phase 1 LifeOS SaaS. The assistant uses real user data (tasks, goals, milestones, calendar events, reminders/notifications, categories, profile/preferences) to provide context-aware recommendations and structured drafts. It does not replace Phase 1 business logic.

## 2. In Scope
- AI chat/conversation interface with persisted history (user-owned).
- AI roadmap generation (structured draft -> user review/edit/approve -> mapped to existing goal/milestone/task records).
- AI task prioritization recommendations (explainable, references real task IDs).
- AI scheduling proposals (availability-aware, conflict-checked, approval required before saving calendar entries).
- Contextual memory (user-managed, selective, confirmation for ambiguous/sensitive items).
- AI web research assistant with source attribution/citations and save/reuse flow.
- Context retrieval, validation, logging/redaction, rate limiting, and tests.

## 3. Out of Scope / Exclusions
- Autonomous execution of consequential changes without explicit user approval.
- Parallel “AI domain” tables for real tasks/goals/milestones/calendar events/reminders.
- Arbitrary SQL/tool execution by the model.
- Cross-user data access or admin/global access.
- Auto-storing every chat message as long-term memory.
- Unverified factual claims presented as facts in research mode.

## 4. Data Access (Allowed)
AI context assembly may read (only current authenticated user):
- User profile/settings (`users`: name/email/timezone/id as needed; never password hash).
- Categories, tasks, goals, milestones, goal-task links.
- Calendar events, reminders, notifications.
- AI conversations/messages, user memories, research sessions/sources owned by the user.

All reads must be permission-checked and minimally scoped to the request.

## 5. Callable Backend Operations / Tools
### Read tools (default)
- Get profile/preferences/timezone.
- List/search tasks (filters), goals/milestones, calendar availability/conflicts, reminders/notifications summary.
- Retrieve relevant memories and recent conversation context.
- Retrieve research session/sources.

### Mutation-capable tools (approval-gated)
These return a validated proposal/preview first; execute only after explicit user confirmation:
- Create roadmap draft; approve/map roadmap draft into existing `goals`/`milestones`/`tasks`/`goal_tasks`.
- Create/update tasks/goals/milestones via existing services (only confirmed actions).
- Propose schedule and, on approval, create calendar events (and optional reminders) via existing services.
- Save memory candidate after confirmation.
- Save research session and convert approved findings into existing goals/tasks.

No tool may bypass existing service validation, ownership checks, or DB constraints.

## 6. Boundaries / Safety Rules
- Backend (Spring Boot) is authoritative for authz, validation, persistence, scheduling/conflict rules.
- AI provider code isolated behind interfaces (`AIProvider`, search provider, embedding provider as needed).
- No secrets/PII/password hashes/tokens in prompts or logs; redact sensitive fields.
- No invented deadlines/appointments/free slots; unknowns must be stated.
- No large roadmap/task generation persisted without approval.
- Validate all structured outputs against schema + business rules before showing as executable.
- User-level isolation on every query and AI record.

## 7. Approval Gates (Required)
User approval required before:
- Creating/updating/deleting real tasks/goals/milestones/goal-task links.
- Saving approved roadmap items into core Phase 1 tables.
- Creating calendar events/reminders from a schedule proposal.
- Saving ambiguous/consequential/sensitive memory.
- Converting research findings into goals/tasks.

Chat may answer/read/analyze without approval when no mutation occurs.

## 8. Context Retrieval Strategy
- Build a per-request context object (not whole DB): request intent + user profile + relevant records + constraints.
- Use deterministic filters first (date range, status, goal/task IDs, ownership, upcoming window).
- Cap item counts/token budget; summarize/truncate safely.
- For scheduling: include calendar events, task durations/deadlines, working-hours/preferences, timezone.
- For roadmap: include goal, existing milestones/tasks, availability, relevant memories.
- For prioritization/progress: include pending/completed tasks, missed deadlines, goal links, milestones.

## 9. Conversation & Memory Storage
- `ai_conversations`: id, user_id, title, timestamps.
- `ai_messages`: id, conversation_id, role (user/assistant/system/tool), content, message_type/status metadata, timestamps.
- `user_memories`: id, user_id, content, category, importance, source, status (candidate/active/rejected/deleted), timestamps.
- Conversation history is stored for UX; only selected confirmed items become memory.
- Memory retrieval is filtered by user + active status + relevance.

## 10. Validation / Error Handling
- Structured output schema validation (JSON/schema mapping) before use.
- Business validation: ownership, real IDs, date order, no overlaps, workload/availability checks, no duplicates.
- Provider errors/timeouts: bounded retries for safe idempotent calls, user-safe error response, no partial silent mutations.
- Tool failures: return actionable error; never claim success.
- Rate limit AI endpoints and log request outcome/cost metadata with redaction.

## 11. Acceptance (Phase 2)
- AI features work with real Phase 1 data and are user-isolated.
- All consequential actions require explicit approval and pass backend validation.
- Conversations/memories/research/roadmaps persist correctly.
- Tests cover schema/ownership/approval gates/conflicts/provider failures.
