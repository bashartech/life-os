# LifeOS Phase 1 â€” Tasks

Source: `phase1.md` (Phase 1: Foundation â€” Personal Management System).  
Status: planning only â€” no implementation until reviewed.

## Locked Decisions
- [x] D1. Scope: deliver Phase 1 end-to-end, but implement tasks one by one (iterative slices).
- [x] D2. Structure: monorepo â€” Next.js frontend at repo root, Spring Boot backend in `/backend`.
- [x] D3. Stack: Next.js + TS + Tailwind + Shadcn UI + React Hook Form + Zod; Java 21 + Maven + Spring Boot + Spring Security + Spring Data JPA + Hibernate + Bean Validation; PostgreSQL (Neon).
- [x] D4. DB: Neon Postgres for main DB (URL provided later via env). Separate Neon test DB/branch for tests. No Docker/Testcontainers (deviation from phase1; document in reports).
- [x] D5. Auth: server-side session with HttpOnly cookie + CSRF token protection; protected routes/APIs; user-owned data only.
- [x] D6. Dev integration: Next.js rewrites/proxy to backend for same-origin cookie/CSRF handling.
- [x] D7. Workflow: docs first, then code. First implementation slice = Scaffold + Auth + DB (auth core only). In-app notifications only.
- [x] D8. Conventions (defaults unless changed): backend package `com.lifeos.backend`, Flyway migrations, `.env.example` + local env files (never commit secrets), UUID IDs, `timestamptz` in UTC.

## 0. Context Gathering & Planning Docs (before code)
- [x] 0.1 Inspect existing project state (frontend-only starter, no backend/db/auth) and record findings.
- [x] 0.2 Create `docs/PROJECT_CONTEXT.md` (what LifeOS is, users, problems, Phase 1 in/out scope, feature behaviors, dependencies).
- [x] 0.3 Create `docs/PHASE_1_REQUIREMENTS.md` (per feature: name, purpose, user interaction, inputs/outputs, business/validation rules, DB/API requirements, errors, acceptance criteria; record assumptions/ambiguities).
- [x] 0.4 Create `docs/ARCHITECTURE.md` (modular monolith, modules, frontend-backend-DB flow, scheduling, ERD, entities/relationships, indexes/constraints, auth/CSRF design, rewrite strategy, env vars, test strategy deviation note).
- [x] 0.5 Create `docs/IMPLEMENTATION_PLAN.md` (ordered slices, task mapping, acceptance checks per slice). Pause for review.

## 1. Slice 1 â€” Scaffold + Auth + DB (Auth Core Only)
### 1A. Repo/Backend Scaffold
- [x] 1.1 Create `/backend` Spring Boot (Java 21, Maven) project with base packages/modules: `auth`, `users`, `common` (+ placeholders for later modules).
- [x] 1.2 Add backend dependencies: web, security, data-jpa, validation, postgresql, flyway, lombok (optional), test deps (JUnit 5, Spring Boot Test, Mockito, security test).
- [x] 1.3 Configure backend env/profiles (`application.yml`): Neon datasource via env (`DATABASE_URL` or `SPRING_DATASOURCE_*` â€” finalize on URL format), JPA/Flyway settings, session/cookie/CSRF settings, timezone defaults.
- [x] 1.4 Add `.env.example` / README notes for required env vars (main DB + test DB). Ensure secrets are gitignored.
- [x] 1.5 Configure Next.js rewrites/proxy to backend API for local dev; document ports and same-origin behavior.
- [~] 1.6 Add base frontend tooling needed for Phase 1 (Tailwind already present; add Shadcn UI setup, React Hook Form, Zod, test setup baseline as needed).

### 1B. Database Foundation (Auth Core)
- [x] 1.7 Create Flyway migration for `users` table (UUID id, name, email unique, password_hash, timezone, timestamps; indexes/constraints).
- [x] 1.8 Create JPA `User` entity + repository with owner-safe queries.

### 1C. Auth Backend (Core)
- [x] 1.9 Define auth/user DTOs and consistent API error/response format (`common`).
- [x] 1.10 Implement password hashing (BCrypt) and registration service (validation, duplicate email handling).
- [x] 1.11 Implement login/logout with Spring Security session (HttpOnly cookie) and CSRF token endpoint/header flow.
- [x] 1.12 Implement protected `/api/users/me` (GET) and authorization rules (unauthenticated -> 401).
- [x] 1.13 Implement auth endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/users/me`.
- [x] 1.14 Add global validation/error handling (Bean Validation, auth errors, not-found, forbidden).
- [~] 1.15 Write/run tests for auth core: unit/service tests, repository/integration tests against Neon test DB/branch, API tests for register/login/logout/me/unauthorized access.

### 1D. Auth Frontend (Core)
- [x] 1.16 Create frontend app shell/layout primitives (sidebar/header placeholders) and route structure for Phase 1 pages.
- [x] 1.17 Implement `/register` page (RHF + Zod) calling backend via rewrite; handle validation/server errors.
- [x] 1.18 Implement `/login` page and session-aware auth state handling (incl. CSRF token fetch/use for mutations).
- [x] 1.19 Implement protected route guard for authenticated pages; redirect unauthenticated users to login.
- [x] 1.20 Implement minimal `/settings` or profile view showing current user (`/api/users/me`) + logout action.
- [ ] 1.21 Write/run frontend tests for auth forms/flows (component/integration as configured). (deferred; no frontend test framework configured yet)
- [x] 1.22 Slice 1 verification: register, login, logout, refresh persistence, protected route/API rejection, no cross-user data exposure baseline.

## 2. Slice 2 â€” Full Feature 1: User Management
- [x] 2.1 Profile update API `PUT /api/users/me` (name/timezone; email remains the immutable login identifier in Phase 1).
- [x] 2.2 Password change API `PUT /api/users/me/password` (current password check, validation, BCrypt rehash).
- [x] 2.3 Account/settings UI for profile update, timezone preference, and password change.
- [x] 2.4 Tests for profile/password flows, validation, and authorization.

## 3. Slice 3 â€” Categories
- [x] 3.1 Create Flyway migration for `categories` (user-owned, name/color, timestamps, constraints/indexes).
- [x] 3.2 Implement category entity/repo/service/controller with ownership enforcement.
- [x] 3.3 Implement category CRUD APIs (list/create/update/delete) and validation.
- [x] 3.4 Build category management UI (create/edit/delete/list) with feedback states.
- [x] 3.5 Write tests (API/ownership; deleting category leaves its tasks uncategorized).

## 4. Slice 4 â€” Task Management
- [x] 4.1 Create Flyway migration for `tasks` (user/category FKs, priority/status enums, due_at, estimated_minutes, completed_at, timestamps, indexes).
- [x] 4.2 Define task business rules (status transitions, overdue logic, validation, ownership).
- [x] 4.3 Implement task entity/repo/service/controller with filtering/search/sort.
- [x] 4.4 Implement APIs: `POST/GET/PUT/PATCH status/DELETE /api/tasks` and `GET /api/tasks/{id}`.
- [x] 4.5 Build `/tasks` UI: list, filters (status/priority/category/due), search, sort, loading/empty/error states.
- [x] 4.6 Build task create/edit form (RHF+Zod) and task detail view `/tasks/[id]`.
- [x] 4.7 Implement complete/reopen/cancel actions with server-confirmed, filter-safe UI updates.
- [x] 4.8 Integrate categories into task create/edit/filter.
- [x] 4.9 Write backend API and frontend interaction tests including invalid inputs, ownership, filtering, and status transitions.

## 5. Slice 5 â€” Dashboard (Personal)
- [x] 5.1 Define dashboard DTO and calculation rules (totals, completed, pending, overdue, due today, active goals, progress, upcoming appointments/reminders, recent activity).
- [x] 5.2 Implement dashboard service/queries (user-scoped) and `GET /api/dashboard`.
- [x] 5.3 Build `/dashboard` UI cards/sections (today tasks, upcoming appointments, goal progress, reminders/activity) with loading/empty/error states.
- [x] 5.4 Write tests for dashboard calculations and API correctness (new/existing user, ownership).

Slice 5 notes: task counts, overdue and due-today items, and recent task activity are live and user-scoped. Due-today boundaries use the user's profile timezone. Goals, appointments, and reminders return empty data until their feature slices are implemented; the UI labels these sections as upcoming. Frontend verification: `npm test -- --run` (5 tests), `npm run lint`, and `npm run build` passed. Backend verification: Maven test suite (18 tests) passed on H2; Neon/Postgres runtime remains unverified.

## 6. Slice 6 â€” Goals & Milestones
- [x] 6.1 Create Flyway migrations for `goals`, `milestones`, and `goal_tasks` (FKs, constraints, indexes).
- [x] 6.2 Define goal/milestone rules and progress formula (documented, deterministic; no silent mixed methods).
- [x] 6.3 Implement goal CRUD APIs and services with ownership enforcement.
- [x] 6.4 Implement milestone APIs/services (`POST/GET /api/goals/{id}/milestones`, update/status as needed).
- [x] 6.5 Implement goal-task linking (`POST /api/goals/{id}/tasks`) and unlink behavior rules.
- [x] 6.6 Build `/goals` and `/goals/[id]` UI (create/edit/archive, milestone management, linked tasks, progress display).
- [x] 6.7 Ensure task completion updates goal progress and dashboard reflects it.
- [x] 6.8 Write tests for goal/milestone/link/progress/ownership.

Slice 6 notes: goal deletion cascades to milestones and task links; deleting a task removes its link, not the goal. Pause/cancel statuses provide non-destructive archive-like handling, while permanent delete is also available. Progress is 100% for a completed goal; otherwise linked task completion takes precedence over milestone completion, then defaults to 0%. Frontend tests (7), lint, production build, and the backend suite (21 tests) passed. Backend tests use H2; Neon/Postgres runtime remains unverified.

## 7. Slice 7 â€” Calendar & Appointments
- [x] 7.1 Create Flyway migration for `calendar_events` (user-owned, start/end, type, location, status, timestamps, indexes).
- [x] 7.2 Define calendar/event business rules (validation, timezone handling, overlap/conflict detection, status).
- [x] 7.3 Implement event CRUD services/APIs: `POST/GET/PUT/DELETE /api/calendar/events` and `GET /api/calendar/events/{id}` (date-range query support).
- [x] 7.4 Build `/calendar` page with daily/weekly/monthly views using a suitable calendar component.
- [x] 7.5 Build event/appointment create-edit UI (time pickers, timezone-aware display) and `/appointments` view/list as needed.
- [x] 7.6 Implement conflict detection feedback and event status/cancel flows.
- [x] 7.7 Write tests for CRUD, ownership, overlap detection, timezone edge cases.

Slice 7 notes: events use UTC instants and the profile timezone for entry/display. Scheduled events cannot overlap for the same user; cancelled events are excluded, and adjacent intervals are allowed. The calendar supports day/week/month views; `/appointments` lists the next 90 days of appointments. Frontend tests (11), lint, production build, and the backend suite (24 tests) passed. Backend tests use H2; Neon/Postgres runtime remains unverified.

## 8. Slice 8 â€” Recurring Tasks & Events
- [x] 8.1 Create Flyway migration for `recurrence_rules` (links to task/event, frequency/interval/days/end_date/timezone).
- [x] 8.2 Define supported recurrence patterns and edit semantics (single occurrence vs series; end/cancel).
- [x] 8.3 Implement recurrence calculation/generation service (safe generation, no duplicates, DST/timezone aware).
- [x] 8.4 Integrate recurrence into task and event create/edit flows (API + UI).
- [x] 8.5 Write tests for recurrence generation, duplicates, DST/timezone changes, and series edits.

Slice 8 notes: daily, weekly (ISO Monday-based intervals and selected weekdays), and monthly (anchored day, clamped to the month’s last day) recurrence is supported. Rules store an IANA timezone; generated rows preserve local wall time across DST, shifting nonexistent times forward. Task series require a due date. Instances are persisted idempotently; starting an already active series returns its existing rule, and task-level locking serializes simultaneous creates. Editing or skipping one instance preserves that exception, while series edits rebuild future unedited instances. Cancelling a series stops generation and cancels its future unedited instances. Event occurrences that conflict with an existing scheduled event are skipped to preserve the no-overlap rule. Full verification uses backend H2 tests, frontend tests, lint, and production build; Neon/Postgres runtime remains unverified.

## 9. Slice 9 â€” Notifications & Reminders (In-App)
- [x] 9.1 Create Flyway migrations for `reminders` and `notifications` (statuses, scheduled/read timestamps, links, indexes).
- [x] 9.2 Define reminder/notification rules (task deadline, appointment, custom, overdue; cancellation; recurring reminders).
- [x] 9.3 Implement reminder CRUD/service logic and notification creation service.
- [x] 9.4 Implement Spring Scheduling processor for due reminders (transactional/state transitions PENDING->PROCESSING->SENT/FAILED; prevent duplicates; retry-safe).
- [x] 9.5 Implement notification APIs (list, unread count, mark read/unread as needed) and reminder APIs.
- [x] 9.6 Build `/notifications` in-app center/panel with polling or refresh strategy; show read/unread and reminder states.
- [x] 9.7 Integrate reminder setup into task/event UI.
- [x] 9.8 Write tests for due detection, duplicate prevention, restart/idempotency behavior, and notification UI/API.

Slice 9 notes: reminder types cover task deadline, appointment, custom, and overdue times. The scheduler polls every 30 seconds, locks each due reminder, and creates at most one in-app notification; failures can be edited and retried. Recurring task and appointment reminders copy to generated occurrences. Cancelling resources or series cancels pending reminders. Backend suite (32 tests), frontend suite (13 tests), lint, and production build pass. Backend tests use H2; Neon/Postgres runtime remains unverified.

## 10. Frontend Polish & Cross-Cutting UX
- [x] 10.1 Ensure required pages exist: `/login`, `/register`, `/dashboard`, `/tasks`, `/tasks/[id]`, `/goals`, `/goals/[id]`, `/calendar`, `/appointments`, `/notifications`, `/settings`.
- [x] 10.2 Apply consistent layout/components (sidebar/header/cards/forms/dialogs/skeletons/empty states) and responsive behavior.
- [x] 10.3 Add accessible form controls/labels/keyboard/focus states and clear success/error feedback.
- [x] 10.4 Add dark/light theme only if kept in scope (default: implement basic theme toggle or document as out-of-scope choice).
- [x] 10.5 Final UI pass for loading/empty/error states across all pages.

Slice 10 complete: kept the responsive, horizontally scrollable mobile navigation and light theme; added a skip link, accessible active-navigation state, wrapped narrow-screen account header, consistent touch target/focus styling, and live loading announcements. Task form validation is programmatically associated with its fields, and the notifications page now distinguishes initial loading, empty, and error/retry states. Theme switching remains out of scope for Phase 1. Verified by production build during Slice 11.

## 11. API Documentation & Quality Gates
- [x] 11.1 Add OpenAPI/Swagger setup and document all endpoints (method, auth, request/response, validation, errors).
- [x] 11.2 Ensure consistent response/error format across controllers.
- [~] 11.3 Backend tests and OpenAPI smoke check pass on H2; no backend formatter is configured. Neon/PostgreSQL migration verification remains unrun because no separate test branch was supplied/configured.
- [x] 11.4 Frontend lint, Vitest suite (13 tests), and production build pass.
- [x] 11.5 Fixed the stale loading-state assertion without weakening its behavior check; resolved a dependency compatibility issue found by the backend suite.

Slice 11 implementation notes: added Springdoc Swagger UI and generated OpenAPI JSON/YAML, documented session-cookie and CSRF-header requirements, grouped routes by API module, and added a complete endpoint reference in `docs/PHASE_1_API_DOCUMENTATION.md`. The global API error handler now maps missing request parameters, unsupported methods/media types, and missing routes into the shared error envelope. Verification: Maven backend suite passes (34 tests, including OpenAPI route/header smoke check) on H2; frontend suite passes (13 tests), lint passes, and `next build` passes. The first build attempt could not fetch Google-hosted Geist fonts in the restricted network; the network-enabled retry succeeded. Neon migration/E2E and manual responsive/accessibility review are still outstanding.

## 12. End-to-End Verification (Phase 1 Required)
- [x] 12.1 API end-to-end flow: register/login -> category -> task -> goal/milestone/link -> complete task -> verify 100% goal progress.
- [x] 12.2 API end-to-end flow: create appointment -> add reminder -> deliver one in-app notification -> repeat scheduler -> logout/login -> verify persisted data.
- [x] 12.3 Security checks: unauthenticated requests blocked; cross-user task/goal/event/reminder/notification access blocked or returns empty user-scoped lists.
- [~] 12.4 Invalid inputs, duplicates, missing CSRF, event conflicts, timezone boundaries, scheduler duplicate prevention, and frontend API retry behavior are covered. Real database failure injection and an actual process restart remain unverified.
- [~] 12.5 Added automated checks for skip navigation, active page state, mobile-nav overflow, and API error recovery. A real desktop/mobile browser pass and keyboard/screen-reader review remain unperformed.

Slice 12 implementation notes: added `PhaseOneWorkflowControllerTest` covering registration through reminders and login persistence, notification delivery idempotency, cross-user isolation, invalid payloads, duplicate categories, and CSRF rejection. Stabilized existing timezone tests so they remain correct when the suite runs late in the local day. Added frontend tests for API failure recovery and accessible responsive navigation. Verification: backend suite passes (36 tests on H2); frontend suite passes (15 tests); lint passes. H2 migration application was exercised by the suite; Neon migration/runtime behavior, fault injection, an actual backend restart, and visual browser viewport checks still need a configured environment/manual pass.

## 13. Required Completion Docs
- [ ] 13.1 Create `docs/PHASE_1_COMPLETION_REPORT.md` (implemented features, verification, migrations, deployment status, known limitations).
- [ ] 13.2 Create `docs/PHASE_1_TEST_REPORT.md` (tests run/passed/failed, bugs found/fixed, remaining issues).
- [ ] 13.3 Create `docs/PHASE_1_API_DOCUMENTATION.md` (or export/reference Swagger + endpoint summary).
- [ ] 13.4 Create `docs/PHASE_1_KNOWN_ISSUES.md` (honest unresolved issues/risks).
- [ ] 13.5 Final gate: do not mark Phase 1 complete while critical tests fail.

## Notes / Deviations to Confirm During Review
- [ ] N1. Phase 1 text mentions Testcontainers/Docker and "secure HttpOnly cookie-based sessions"; we will use Neon test DB/branch (no Docker) and session+CSRF â€” confirm accepted.
- [ ] N2. "Account settings / change password / timezone preferences" are included in Feature 1 but Slice 1 is auth-core only; full Feature 1 finishes in Slice 2.
- [ ] N3. Recurring tasks/events + reminder processor are complex; implement after core CRUD slices to reduce risk.
- [ ] N4. Neon URL/env var names will be finalized when you provide the connection string.




## Slice 0/1 Implementation Notes (2026-12-14)
- [x] Slice 0 complete (docs created).
- [x] Slice 1 auth-core complete.
- [x] Root `app/` moved to `src/app/`; duplicate root app removed; `@/* -> ./src/*`.
- [x] Backend scaffolded: `/backend` Spring Boot 3.4.5, Java 21, Maven pom, Flyway V1 users table.
- [x] Auth APIs: register/login/logout/csrf/me, session HttpOnly cookie + CSRF, BCrypt, validation/error handling.
- [x] Frontend: login/register pages (RHF+Zod), protected app shell/guard, dashboard placeholder, settings profile+logout.
- [x] Verified: `mvn test` PASS (4 tests), `npm run lint` PASS, `npm run build` PASS.
- [ ] 1.6 partial: RHF/Zod added; Shadcn UI + full frontend test baseline deferred.
- [ ] 1.15 partial: backend tests pass on H2 test profile; Neon test DB/branch integration not run.
- [ ] 1.21 deferred: no frontend automated test framework configured yet.
- [ ] Real Neon E2E not executed by agent; `.env` contains DATABASE_URL (not printed). Run: backend `mvn spring-boot:run`, frontend `npm run dev`.

## Slice 3 Implementation Notes (2026-12-14)
- [x] Categories backend: Flyway V2__create_categories.sql, entity/repo/service/controller, ownership-scoped CRUD.
- [x] APIs: GET/POST/PUT/DELETE /api/categories with validation + duplicate-name 409.
- [x] Frontend: /categories page (list/create/edit/delete + loading/error/success states) and nav link.
- [x] Verified: `mvn test` PASS (7 tests incl. category CRUD/ownership/duplicate/auth), `npm run lint` PASS, `npm run build` PASS.
- [x] 3.5 verified in Slice 4: deleting a category leaves the task intact and uncategorized (`category_id` is set to NULL).

## Slice 2 Implementation Notes (2026-12-14)
- [x] Profile and timezone updates are user-session scoped; email is read-only by design for Phase 1.
- [x] Password changes verify the current password, reject weak/reused values, and store a new BCrypt hash.
- [x] Settings page supports profile/timezone updates and password changes with validation and success/error feedback.
- [x] Backend API tests cover unauthenticated access, timezone validation, safe profile responses, invalid current password, weak/reused passwords, and old/new credential behavior.
- [x] Verified: `mvn test` PASS (11 tests), `npm run lint` PASS, `npm run build` PASS. Tests use the H2 test profile; Neon integration remains unverified.

## Slice 4 Implementation Notes (2026-12-15)
- [x] Flyway V3 creates tasks with user/category foreign keys, check constraints, UTC timestamps, and indexes. Category deletion sets task.category_id to NULL.
- [x] Task CRUD, ownership checks, category ownership, validation, query filters/search, priority/deadline sorting, and status changes are implemented. Lists are paginated (50 default, 100 maximum).
- [x] Business rules: PENDING -> IN_PROGRESS/COMPLETED/CANCELLED; IN_PROGRESS -> PENDING/COMPLETED/CANCELLED; COMPLETED/CANCELLED -> PENDING. Completion sets `completed_at`; reopening/cancelling clears it. Overdue excludes completed/cancelled and `today` uses the saved user timezone.
- [x] `/tasks` and `/tasks/[id]` screens support category assignment, filters, search, edit, completion, cancellation, reopening, and deletion.
- [x] Automated tests cover API lifecycle/validation/ownership/due filters/category deletion/pagination and UI task creation/validation/list filtering/status update (16 backend tests + 3 UI tests pass).
- [ ] Neon/PostgreSQL integration run remains unverified; automated backend tests run on H2.
