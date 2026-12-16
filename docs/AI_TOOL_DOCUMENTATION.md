# LifeOS AI Action Tools

## Execution model

The OpenAI Agents SDK agent runs in the Next.js server runtime and calls Groq's OpenAI-compatible Chat Completions endpoint. The API key and model stay in server environment variables. The browser cannot call the model directly.

For roadmap generation, the model does **not** receive database-write tools. The application loads authenticated context, asks the model for structured JSON, validates it, and saves it as a user-owned draft. Spring Boot owns authorization, validation, persistence, and all writes to Phase 1 domain tables.

## Read tools

| Operation | Endpoint/service | Access |
|---|---|---|
| Read bounded LifeOS context | `GET /api/ai/context` → `AiContextService` | Authenticated user's open tasks, active goals and milestones, upcoming calendar entries and reminders |
| List roadmap drafts | `GET /api/ai/roadmaps` → `RoadmapDraftService.list` | Drafts owned by the signed-in user |
| Read canonical goal/task data after save | Existing `GET /api/goals`, `GET /api/tasks` | Existing owner-scoped Phase 1 APIs |

## Draft tools

| Operation | Endpoint/service | Effect |
|---|---|---|
| Generate roadmap proposal | `POST /api/ai/roadmaps/generate` → Next.js route → `runLifeOsJsonAgent` | Uses current-user context and Groq JSON mode with a bounded output budget; validates model output and retries once; creates no core records |
| Save draft | `POST /api/ai/roadmaps` → `RoadmapDraftService.create` | Stores a user-owned `DRAFT` in `ai_roadmap_drafts` |
| Edit draft | `PUT /api/ai/roadmaps/{id}` → `RoadmapDraftService.update` | Revalidates and replaces only the user's unapproved draft |
| Discard draft | `DELETE /api/ai/roadmaps/{id}` | Deletes only the user's unapproved draft |

## Approval-gated write tool

`POST /api/ai/roadmaps/{id}/approve` calls `RoadmapDraftService.approve`. It locks and revalidates the owned draft, then in one database transaction calls the existing `GoalService.create`, `GoalService.addMilestone`, `TaskService.create`, and `GoalService.linkTask` methods. A successful response marks the draft approved and stores the created goal ID. A repeated approval returns the existing result; it does not create duplicate records. If any service rejects the plan, the transaction rolls back.

These are server-side application operations, not model-invoked Agents SDK function tools. The model only drafts JSON; user approval in the roadmap UI is what triggers the backend write. Future model-callable tools belong in the Step 8 authenticated tool catalog and must follow the same validation and approval boundaries.

### Chat task actions

The authenticated chat message route recognizes clear create, update, and delete task requests. The server-side Agents SDK returns a bounded JSON description; the route validates it, resolves update/delete targets against the signed-in user's task search, resolves category names against that user's categories, and stores a proposal. A new task with an identical title is stopped with a duplicate warning. Ambiguous or missing targets produce a clarification message without an action. No task is changed when the chat turn is saved.

On approval, Spring's `AiTaskActionService` rechecks ownership, proposal shape, allowed fields, task status, and the expected target title, then calls the existing `TaskService.create`, `update`, `delete`, or `updateStatus` inside the proposal-decision transaction. Dismissal has no side effects. Update payloads contain only requested fields; the backend merges them with current values so a partial change does not erase unrelated task data. A stale title requires the user to request a fresh proposal. Deleting a recurring occurrence follows the existing recurrence cancellation behavior.

Supported chat writes are task create, task partial update (title, description, priority, due date, estimate, category, or open status), task delete, and task completion. Dates without a time are made explicit as end-of-day in the user's timezone in the proposal. Goals, milestones, appointments, events, and recurrence-rule editing are not yet chat write actions. Task reads use the existing owner-scoped `GET /api/tasks` and category reads use `GET /api/categories`; all writes remain in Spring Boot.

## Safety boundaries

- Every endpoint uses the session cookie; mutations also require CSRF.
- Draft lookups are scoped by authenticated user ID.
- The model cannot select user IDs or call SQL/services directly.
- The Agents SDK requests JSON mode for roadmap output; configurable limits default to 6,000 output tokens and 40,000 characters (`AI_ROADMAP_MAX_OUTPUT_TOKENS`, `AI_ROADMAP_MAX_OUTPUT_CHARS`). The route parses and validates against its own schema and makes one correction attempt before returning an error.
- Backend validation limits roadmap size, checks required fields, valid priorities, unique task titles, date ordering, and task/milestone/goal deadline consistency.
- Core records are created only after an explicit UI approval, using existing service ownership and validation rules.
- Task dependency order is stored with the roadmap draft and restricted to earlier tasks to prevent cycles. Phase 1 has no canonical task-dependency relation, so those dependency notes are not copied into task records on approval.
- Long-term memories are not included because memory storage/retrieval is a later slice; the roadmap request can accept optional user-provided background and weekly hours.
