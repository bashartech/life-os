# LifeOS — Project Context (Phase 1)

## What LifeOS Is
LifeOS is a personal life-management web application. Phase 1 delivers a reliable, non-AI foundation for managing daily responsibilities, long-term goals, schedules, and reminders in one place.

## Who It Is For
Individuals who want a single workspace to plan tasks, track goals, manage appointments, and receive reminders (students, professionals, and personal users).

## Problems It Solves
- Scattered tasks, goals, and appointments across multiple tools.
- No clear link between daily work and long-term goals.
- Missed deadlines/appointments due to weak reminder visibility.
- No single view of current workload and progress.

## Phase 1 Outcome
A fully functional personal management platform with persistent PostgreSQL storage, authentication/authorization, validation, and a responsive UI. No AI features.

## Technology / Constraints (Locked)
- Frontend: Next.js (App Router), TypeScript, Tailwind CSS, Shadcn UI, React Hook Form, Zod.
- Backend: Java 21, Spring Boot, Spring Security, Spring Data JPA, Hibernate, Bean Validation, REST APIs, Maven.
- Database: PostgreSQL on Neon (main DB URL provided via env later). Flyway migrations.
- Auth: server session with HttpOnly cookie + CSRF token for mutating requests.
- Dev integration: Next.js rewrites/proxy to backend (same-origin).
- Testing: JUnit 5, Mockito, Spring Boot Test; frontend tests (Vitest/Jest + RTL) as configured; Playwright/Postman optional where useful.
- No Docker/Testcontainers. Integration tests use a separate Neon test DB/branch (documented deviation from `phase1.md`).
- Monorepo: frontend at repo root, backend in `/backend`.

## What Users Can Accomplish (Phase 1)
- Register, log in/out, and manage their profile/settings.
- View a dashboard summarizing tasks, goals, appointments, and reminders.
- Create/manage tasks with priority, status, deadlines, categories, filtering/search/sorting.
- Create/manage categories.
- Create/manage goals, milestones, and link tasks to goals; see progress.
- Manage calendar events/appointments in day/week/month views with conflict detection.
- Create recurring tasks/events.
- Receive in-app reminders/notifications for due tasks/appointments and mark them read.

## Features Included in Phase 1
1. Authentication and user management.
2. Personal dashboard.
3. Task management.
4. Categories.
5. Goal management (including milestones and goal-task links).
6. Calendar and appointment management.
7. Recurring tasks and events.
8. Notifications and reminders (in-app).

## Features Intentionally Excluded (Phase 1)
- AI assistant/planning/summarization/recommendations.
- Email/push/SMS notifications (in-app only).
- Team/shared workspaces, collaboration, or multi-user sharing.
- Mobile native apps.
- Third-party calendar sync (Google/Outlook), file uploads, billing.
- Automatic schema creation in production (Flyway required).

## Expected Feature Behavior (Summary)
- **Auth**: users register/login with email+password; passwords hashed (BCrypt); session cookie is HttpOnly; CSRF token required for mutations; protected pages/APIs reject unauthenticated access.
- **Ownership**: every personal record is user-owned; APIs return only the current user's data; cross-user access returns 404/403 as appropriate without leaking existence.
- **Dashboard**: aggregates are computed from real DB records for the current user; new users see zero/empty states.
- **Tasks**: CRUD + status transitions (PENDING/IN_PROGRESS/COMPLETED/CANCELLED), priorities (LOW/MEDIUM/HIGH/URGENT), due dates, estimated minutes, category assignment, search/filter/sort, recurring support.
- **Categories**: user-managed; tasks may reference categories; deleting a category must not delete tasks (tasks become uncategorized / FK set null).
- **Goals**: CRUD + statuses (NOT_STARTED/IN_PROGRESS/COMPLETED/PAUSED/CANCELLED), target dates, milestones, task links, deterministic progress calculation.
- **Calendar**: events/appointments with start/end, type, location, status; day/week/month views; timezone-aware; overlap/conflict detection.
- **Recurrence**: rules for tasks/events (frequency/interval/days/end date/timezone); safe generation with no duplicates; supports series edits/cancel.
- **Reminders/Notifications**: scheduled reminders processed by Spring Scheduling; in-app notification center with read/unread; duplicate-send prevention and retry-safe state transitions.

## Feature Dependencies
- Auth/users -> required by all other features (ownership).
- Categories -> used by tasks (optional).
- Tasks -> used by dashboard, goals progress, reminders.
- Goals/milestones/goal_tasks -> depend on tasks (optional links) and users.
- Calendar events -> depend on users; feed dashboard/reminders.
- Recurrence rules -> depend on tasks/events.
- Reminders/notifications -> depend on tasks/events/users and scheduler.

## Assumptions (to resolve before/while implementing)
- A1. Registration is open (no invite/email verification) in Phase 1.
- A2. Email is unique and used as login identifier; email change (if allowed) requires uniqueness check.
- A3. Password minimum 8 chars; max reasonable length; no plaintext storage/logging.
- A4. Default timezone is UTC unless user sets one; timestamps stored as `timestamptz` (UTC).
- A5. Deleting a category sets `tasks.category_id` to NULL.
- A6. Goal progress formula: if linked tasks exist, `completed_linked_tasks / total_linked_tasks * 100`; else if milestones exist, `completed_milestones / total_milestones * 100`; else 0%. (Deterministic; documented.)
- A7. Calendar conflicts are detected for overlapping active events for the same user and surfaced as a validation/conflict error (409) with details.
- A8. Reminders are in-app only; delivery means notification record created and visible in notification center.
- A9. Neon test DB/branch is provided separately; tests must not run against main DB.
- A10. "Recent activities" dashboard section is derived from recent task/goal/event/notification records (simple, read-only).
