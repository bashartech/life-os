# LifeOS — Phase 1 Architecture

## Overview
Modular monolith in a single monorepo:
- `app/`, `src/` frontend (Next.js App Router, TS) at repo root.
- `/backend` Spring Boot (Java 21, Maven) REST API.
- PostgreSQL on Neon.
- Spring Scheduling for reminder processing.

Frontend -> (same-origin `/api/*` rewrite) -> Next.js dev server -> Spring Boot -> Neon Postgres.

## Modules (Backend)
`common` (errors, security helpers, config), `auth`, `users`, `categories`, `tasks`, `goals` (includes milestones/goal_tasks), `calendar` (events/appointments), `notifications` (reminders + notifications), `dashboard`.

Package root: `com.lifeos.backend`.

## API / Security Design
- **Auth**: Spring Security form-less JSON auth with server session (`JSESSIONID` HttpOnly, SameSite=Lax, Secure in prod). 
- **CSRF**: enabled. `GET /api/auth/csrf` returns token; frontend sends `X-XSRF-TOKEN` header on mutating requests. Session cookie + CSRF token work same-origin via Next.js rewrites.
- **Authorization**: all `/api/**` except register/login/csrf require authentication. Resource access always filtered by current user ID.
- **Passwords**: BCrypt. No plaintext storage/logging.
- **Validation**: Bean Validation on DTOs; controller advice maps to consistent error JSON.
- **CORS**: not required for primary dev flow because of same-origin rewrites; keep minimal config for direct access if needed.

## Frontend Design
- Next.js App Router pages for required routes.
- API client wrapper uses same-origin `/api` paths, includes credentials/cookies and CSRF header for mutations.
- RHF + Zod schemas mirror backend validation.
- Shadcn UI components for forms/dialogs/tables/cards.
- Protected client route guard checks `/api/users/me` session.

## Data Model (ER Summary)
- `users (1) -> (many) categories/tasks/goals/calendar_events/reminders/notifications/recurrence_rules`
- `categories (1) -> (many) tasks` (nullable FK, ON DELETE SET NULL)
- `goals (1) -> (many) milestones`
- `goals (many) <-> (many) tasks` via `goal_tasks` (unique pair)
- `tasks (1) -> (many) reminders` (nullable)
- `calendar_events (1) -> (many) reminders` (nullable)
- `tasks/calendar_events (1) -> (0..1/many) recurrence_rules` (phase design: one active rule per item; enforce in service)

### Entities (key fields)
- **users**: id UUID PK, name, email unique (lowercased), password_hash, timezone, created_at, updated_at.
- **categories**: id UUID, user_id FK, name, color, created_at; unique(user_id, lower(name)).
- **tasks**: id UUID, user_id FK, category_id FK nullable, title, description, priority, status, due_at, estimated_minutes, completed_at, created_at, updated_at.
- **goals**: id UUID, user_id FK, title, description, category, target_date, status, created_at, updated_at.
- **milestones**: id UUID, goal_id FK, title, description, due_date, status, completed_at.
- **goal_tasks**: id UUID, goal_id FK, task_id FK; unique(goal_id, task_id).
- **calendar_events**: id UUID, user_id FK, title, description, start_at, end_at, event_type (APPOINTMENT/EVENT), location, status (SCHEDULED/CANCELLED), created_at, updated_at. Store UTC instants; enforce per-user overlap checks for scheduled events using half-open intervals.
- **reminders**: id UUID, user_id FK, task_id/event_id nullable links, reminder_type, scheduled_at, lead_minutes, recurring_template/source_reminder_id, status (`PENDING/PROCESSING/SENT/FAILED/CANCELLED`), processing_started_at, sent_at, created_at, updated_at. Deadline and appointment reminders store a lead time; overdue reminders fire after the task due time; custom reminders store an explicit instant.
- **notifications**: id UUID, user_id FK, unique reminder_id FK, title, message, notification_type, read_at, created_at. A reminder can create at most one in-app notification.
- **recurrence_rules**: id UUID, user_id FK, exactly one root task/event FK, frequency, interval_value, days_of_week, inclusive end_date, timezone, ACTIVE/CANCELLED status. Unique root FKs enforce one series per item.
- Generated tasks/events carry `recurrence_rule_id`, `recurrence_occurrence_at`, and `recurrence_exception`; unique (rule, occurrence instant) keys prevent duplicates and exception rows preserve single-occurrence edits.

All timestamps `timestamptz` UTC. Add indexes on user_id + due/start/scheduled fields and lookup FKs.

## Migrations
- Flyway SQL migrations in `backend/src/main/resources/db/migration`.
- No Hibernate auto DDL in prod (`ddl-auto=validate`).

## Scheduling / Reminders
- `@EnableScheduling` worker polls due reminders every 30 seconds (`status=PENDING and scheduled_at <= now`).
- Each reminder is locked and processed in a transaction through PENDING -> PROCESSING -> SENT; an error rolls back delivery and a separate transaction marks it FAILED. Editing a failed reminder requeues it.
- A unique notification per reminder and the row lock make delivery idempotent across polling cycles and concurrent workers. On SENT, create an in-app notification only.
- Active recurring task-deadline and appointment reminder templates are copied to generated occurrences; custom one-time reminders are not copied. Cancelling a task, event, occurrence, or series cancels its pending reminders.

## Env / Config
- `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` (or `DATABASE_URL` mapped) for main DB.
- Separate test DB vars/profile (Neon branch/db) for integration tests.
- Frontend: `NEXT_PUBLIC_APP_URL` optional; API calls use same-origin `/api`.
- Secrets never committed; `.env.example` provided.

## Testing Strategy
- Backend: JUnit/Mockito unit tests; Spring Boot integration/API tests using Neon test DB profile (no Docker/Testcontainers; deviation from phase1). 
- Frontend: Vitest/Jest + React Testing Library for forms/components; Playwright optional for E2E.
- Verification includes required end-to-end flow and cross-user security checks.

## Deviations / Notes
- Testcontainers not used (no Docker). Use Neon test DB/branch instead.
- Reminder delivery is in-app only.
- Slice 1 delivers auth core; full Feature 1 profile/password/settings completed in Slice 2.
