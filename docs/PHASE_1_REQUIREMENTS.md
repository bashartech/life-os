# LifeOS — Phase 1 Requirements

This document defines Phase 1 scope and acceptance criteria. No unclear requirement is implemented silently; ambiguities are recorded as assumptions.

## Global Rules
- All records are owned by a user (`user_id`); never expose cross-user data.
- Auth required for all non-auth endpoints.
- Use UUID IDs, `timestamptz` UTC timestamps, Flyway migrations.
- Validation: Bean Validation (backend) + Zod/RHF (frontend). Return clear 400 errors.
- Error format (JSON): `{ "error": { "code": "STRING", "message": "...", "details": [...] } }`.
- Pagination/filtering: list endpoints accept filters; default sort is sensible (e.g., due/start asc). Paginate where needed (`page`,`size`) or return bounded lists (documented per endpoint).

## Feature 1: Authentication and User Management
**Purpose:** Secure access to a personal workspace.
**User interaction:** Register/login/logout; view/update profile; change password; set timezone.
**Inputs:** register `{name,email,password,timezone?}`; login `{email,password}`; profile update `{name,timezone}`; password change `{currentPassword,newPassword}`.
**Outputs:** user profile (no password hash); session cookie set/cleared; CSRF token.
**Business rules:** email unique (case-insensitive); password hashed with BCrypt; session invalidated on logout; password change requires current password.
**Validation:** name 1-100; valid email; password min 8 max 128; timezone valid IANA/ZoneId.
**DB:** `users`.
**APIs:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/csrf`, `GET /api/users/me`, `PUT /api/users/me`, `PUT /api/users/me/password`.
**Errors:** 400 validation, 401 invalid credentials/unauthenticated, 409 email exists, 403 CSRF missing/invalid.
**Acceptance:** register/login/logout works; invalid creds rejected; no plaintext passwords; protected APIs reject unauthenticated; no cross-user access.

## Feature 2: Personal Dashboard
**Purpose:** One view of current responsibilities.
**User interaction:** Open dashboard after login.
**Inputs:** none (optional date/timezone context from user profile).
**Outputs:** `{taskTotals,completedTasks,pendingTasks,overdueTasks,dueToday,upcomingAppointments,activeGoals,goalProgressSummary,recentActivities,upcomingReminders}`.
**Business rules:** all metrics are scoped to the authenticated user. `taskTotals` includes every status; `completedTasks` counts COMPLETED; `pendingTasks` counts PENDING and IN_PROGRESS; `overdueTasks` counts due before now with PENDING or IN_PROGRESS status. `dueToday` and `dueTodayCount` include every task due within the user's local day, including completed/cancelled items, so the list reflects what was scheduled. `recentActivities` is the five most recently updated task snapshots (the task schema does not yet retain a historical event log). Upcoming appointments, active goals, goal progress, and pending upcoming reminders are read from their owning feature data.
**Validation:** n/a.
**DB:** reads `tasks, goals, calendar_events, reminders, notifications`.
**API:** `GET /api/dashboard`.
**Errors:** 401 unauthenticated.
**Acceptance:** values match DB; correct for new/existing users; user-scoped only.

## Feature 3: Task Management
**Purpose:** Organize everyday responsibilities.
**User interaction:** create/edit/delete/view tasks; change status; filter/search/sort.
**Inputs:** `{title,description?,priority,status?,dueAt?,estimatedMinutes?,categoryId?}`; status patch `{status}`.
**Outputs:** task object/list.
**Business rules:** priorities LOW/MEDIUM/HIGH/URGENT; statuses PENDING/IN_PROGRESS/COMPLETED/CANCELLED; completing sets `completed_at`; reopening clears `completed_at`; dueAt/estimatedMinutes optional but validated.
Status transitions: PENDING -> IN_PROGRESS/COMPLETED/CANCELLED; IN_PROGRESS -> PENDING/COMPLETED/CANCELLED; COMPLETED or CANCELLED -> PENDING (reopen). Repeating the current status is idempotent. Overdue means due before now while status is PENDING or IN_PROGRESS. The `today` due filter uses the user's saved timezone.
**Validation:** title 1-200; description <= 5000; estimatedMinutes > 0; dueAt parseable ISO; category must belong to user.
**DB:** `tasks`, `categories`.
**APIs:** `POST /api/tasks`, `GET /api/tasks`, `GET /api/tasks/{id}`, `PUT /api/tasks/{id}`, `PATCH /api/tasks/{id}/status`, `DELETE /api/tasks/{id}`.
List query filters: `status`, `priority`, `categoryId`, `due` (`overdue`, `today`, `upcoming`, `no_due`), and case-insensitive `search`; sort fields are `dueAt`, `priority`, `title`, `status`, `createdAt`, and `updatedAt`, with `direction=asc|desc`. Lists return `{items,page,size,totalItems,totalPages}`; defaults are page 0/size 50 and size is capped at 100.
**Errors:** 400 validation, 401, 404 not found (or not owned), 409 invalid status transition (if enforced).
**Acceptance:** CRUD persists; filters/search/sort work; invalid data rejected; ownership enforced; dashboard reflects changes.

## Feature 4: Categories
**Purpose:** Organize activities by context.
**User interaction:** create/edit/delete/list categories; assign to tasks.
**Inputs:** `{name,color?}`.
**Outputs:** category object/list.
**Business rules:** category names unique per user (case-insensitive); deleting category nulls task.category_id (no task deletion).
**Validation:** name 1-50; color hex or token.
**DB:** `categories`.
**APIs:** `POST /api/categories`, `GET /api/categories`, `PUT /api/categories/{id}`, `DELETE /api/categories/{id}`.
**Errors:** 400, 401, 404, 409 duplicate name.
**Acceptance:** user can manage own categories; tasks can use categories; delete category does not delete tasks.

## Feature 5: Goal Management
**Purpose:** Manage long-term objectives.
**User interaction:** create/edit/archive/delete goals; add milestones; link tasks; view progress.
**Inputs:** goal `{title,description?,category?,targetDate?,status?}`; milestone `{title,description?,dueDate?,status?}`; link `{taskId}`.
**Outputs:** goal/milestone objects; goal detail includes progress.
**Business rules:** goal statuses are NOT_STARTED/IN_PROGRESS/COMPLETED/PAUSED/CANCELLED; milestone statuses are NOT_STARTED/IN_PROGRESS/COMPLETED. Progress is 100% for a COMPLETED goal. Otherwise, when one or more tasks are linked, progress is the rounded percentage of linked tasks in COMPLETED status (all linked tasks remain in the denominator, including cancelled tasks). With no linked tasks, progress is the rounded percentage of completed milestones; with neither, it is 0%. Task status changes affect the next goal/dashboard read automatically; goal status is not inferred from progress. Marking a milestone COMPLETED sets `completed_at`; reopening clears it. Deleting a goal cascades to its milestones and links, while deleting a linked task removes only its link.
**Validation:** title 1-200; target/due dates valid; linked task must belong to same user.
**DB:** `goals`, `milestones`, `goal_tasks`, `tasks`.
**APIs:** `POST /api/goals`, `GET /api/goals`, `GET /api/goals/{id}`, `PUT /api/goals/{id}`, `DELETE /api/goals/{id}`, `POST /api/goals/{id}/milestones`, `GET /api/goals/{id}/milestones`, `PATCH /api/goals/{id}/milestones/{milestoneId}`, `POST /api/goals/{id}/tasks`, `DELETE /api/goals/{id}/tasks/{taskId}`.
**Errors:** 400 validation, 401 unauthenticated, 404 missing/not-owned goal/task/milestone/link, 409 duplicate task link. Task links may only connect records owned by the same user; a task can link to multiple goals.
**Acceptance:** goals/milestones/linking work; progress accurate; ownership enforced.

## Feature 6: Calendar and Appointment Management
**Purpose:** Unified time management.
**User interaction:** view day/week/month calendar; create/edit/delete events/appointments.
**Inputs:** `{title,description?,startAt,endAt,eventType,location?,status?}`.
**Outputs:** event object/list.
**Business rules:** `startAt < endAt`; times are accepted as ISO instants and stored UTC, then displayed/entered in the user's profile timezone. Event types are APPOINTMENT/EVENT; statuses are SCHEDULED/CANCELLED. Scheduled events for the same user may not overlap; intervals use `[startAt,endAt)`, so an event may start exactly when another ends. Cancelled events do not block scheduling. Conflict checks also apply when an event is updated or restored to SCHEDULED. Date-range listing includes startAt >= from and startAt < to; both range bounds must be supplied together.
**Validation:** title 1-200; valid ISO instants; end after start; location <= 255; event type/status must be supported.
**DB:** `calendar_events`.
**APIs:** `POST /api/calendar/events`, `GET /api/calendar/events?from=&to=`, `GET /api/calendar/events/{id}`, `PUT /api/calendar/events/{id}`, `PATCH /api/calendar/events/{id}/status`, `DELETE /api/calendar/events/{id}`. Omitting both date bounds lists the user's events in start-time order.
**Errors:** 400, 401, 404, 409 conflict.
**Acceptance:** correct local-time display; overlaps detected; CRUD works; user-scoped.

## Feature 7: Recurring Tasks and Events
**Purpose:** Repeat activities automatically.
**User interaction:** set recurrence on task/event; edit/cancel series.
**Inputs:** `{frequency,interval,daysOfWeek?,endDate?,timezone}`.
**Outputs:** recurrence rule; generated occurrences.
**Business rules:** supported frequencies DAILY/WEEKLY/MONTHLY; interval is 1-365. DAILY repeats every `interval` local dates at the root item's local wall time. WEEKLY repeats on selected weekdays in ISO Monday-based weeks every `interval` weeks; if no weekdays are supplied, use the root weekday. MONTHLY repeats on the root day of month, clamped to the month's final day (Jan 31 -> Feb 28/29 -> Mar 31). `endDate` is inclusive in the rule timezone. The timezone must be a valid IANA zone. DST gaps shift the occurrence forward by the gap; ambiguous fall-back times use the earlier offset. Generated occurrences are materialized and uniquely keyed by rule + occurrence instant; list reads and dashboard/calendar reads generate within a bounded horizon (up to five years; task lists/dashboard generate one year). Repeated generation is idempotent. Saving a series rule rebuilds future unedited occurrences while retaining completed tasks and individually edited occurrences. Cancel series marks remaining future tasks/events cancelled and prevents future generation; deleting a series root removes the rule and its generated rows. Editing/cancelling a single generated occurrence affects that occurrence only; deleting a generated task/event cancels that one occurrence. Task recurrence requires a due date.
**Validation:** valid frequency/interval/timezone; weekdays are only supported for WEEKLY; endDate must be on or after the series start date.
**DB:** `recurrence_rules`, `tasks`, `calendar_events`.
**APIs:** `POST/GET/PUT/DELETE /api/tasks/{id}/recurrence`, `POST/GET/PUT/DELETE /api/calendar/events/{id}/recurrence`. GET can use a root item or any generated occurrence. POST creates/restarts a rule; PUT edits/reactivates the series; DELETE cancels it.
**Errors:** 400, 401, 404, 409 duplicate occurrence/generation conflict.
**Acceptance:** correct next occurrences; no duplicates; predictable edits.

## Feature 8: Notifications and Reminders
**Purpose:** Notify users about upcoming responsibilities.
**User interaction:** create/cancel reminders; view notification center; mark read.
**Inputs:** reminder `{type,taskId?,eventId?,scheduledAt?,leadMinutes?}` with types TASK_DEADLINE, APPOINTMENT, CUSTOM, OVERDUE.
**Outputs:** reminder/notification objects/lists and an unread count.
**Business rules:** reminder states PENDING/PROCESSING/SENT/FAILED/CANCELLED; deadline/appointment reminders are scheduled by lead minutes, overdue reminders at due time plus an optional delay, and custom reminders at an explicit instant. The scheduler processes due PENDING reminders transactionally; delivery creates one in-app notification per reminder. Active recurring task and appointment reminder templates copy to generated occurrences. Resource cancellation cancels pending reminders; failed reminders can be edited and retried.
**Validation:** linked references must belong to the authenticated user; deadline/overdue types require a task with a due date; APPOINTMENT requires an active event; CUSTOM requires a scheduledAt instant and may be linked to one task or event or left unlinked.
**DB:** `reminders`, `notifications`.
**APIs:** `POST/GET /api/reminders`, `PUT/DELETE /api/reminders/{id}`, `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/{id}` with `{read:boolean}`.
**Errors:** 400, 401, 404.
**Acceptance:** reminders trigger correctly; duplicates prevented; failed can retry; read/unread works.

## Cross-Cutting Acceptance
- Responsive UI (desktop/mobile), accessible forms, loading/empty/error states.
- Consistent API errors and auth/ownership enforcement.
- Flyway migrations apply cleanly to Neon.
- No critical failing tests before claiming completion.
