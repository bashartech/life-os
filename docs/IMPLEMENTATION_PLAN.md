# LifeOS — Phase 1 Implementation Plan

## Approach
Docs-first, then implement one slice at a time. Each slice must pass its checks before moving on.

## Slice Order
1. **Slice 0 — Docs/Planning (this step)**
   - Deliver: PROJECT_CONTEXT, PHASE_1_REQUIREMENTS, ARCHITECTURE, IMPLEMENTATION_PLAN.
   - Check: docs align with `phase1.md` and locked decisions.

2. **Slice 1 — Scaffold + Auth + DB (Auth Core)**
   - Deliver: `/backend` Maven Spring Boot app; Neon/Flyway config; `users` migration; register/login/logout/csrf/me APIs; session+CSRF security; Next.js rewrites; login/register/protected shell.
   - Check: register/login/logout/me works; unauthenticated blocked; CSRF enforced on mutations; Flyway applies.

3. **Slice 2 — User Management (Feature 1 complete)**
   - Deliver: profile update, password change, timezone settings UI/APIs.
   - Check: validation + ownership + password rehash tests pass.

4. **Slice 3 — Categories**
   - Deliver: category CRUD + UI; task FK nullable behavior.
   - Check: duplicate/ownership rules; delete category keeps tasks.

5. **Slice 4 — Tasks**
   - Deliver: task CRUD/status/filter/search/sort + UI.
   - Check: validation, ownership, status transitions, dashboard-impacting fields.

6. **Slice 5 — Dashboard**
   - Deliver: dashboard API + UI aggregates.
   - Check: counts match DB for new/existing user.

7. **Slice 6 — Goals/Milestones/Links**
   - Deliver: goals/milestones/goal_tasks + progress + UI.
   - Check: deterministic progress updates on task completion.

8. **Slice 7 — Calendar/Appointments**
   - Deliver: event CRUD + day/week/month views + conflict detection.
   - Check: timezone correctness and overlap 409.

9. **Slice 8 — Recurrence**
   - Deliver: recurrence rules + generation + UI integration.
   - Check: no duplicates; DST/timezone safe; series edit rules.

10. **Slice 9 — Notifications/Reminders**
    - Deliver: reminders/notifications tables/APIs/scheduler/in-app center.
    - Check: due processing idempotent; read/unread; restart-safe.

11. **Slice 10 — Frontend Polish & Cross-Cutting UX**
   - Deliver: consistent responsive layout, accessible navigation/forms, clear loading/empty/error states.
   - Check: keyboard focus and mobile navigation work; all user-facing async pages have loading, empty, and error feedback.

12. **Slice 11 — API Documentation & Quality Gates**
   - Deliver: generated OpenAPI/Swagger UI, endpoint reference, consistent API error envelope, frontend/backend quality gates.
   - Check: OpenAPI renders; endpoints, auth, CSRF, validation, and errors are documented; configured tests/lint/build pass.

13. **Slice 12 — End-to-End Verification**
   - Deliver: manual workflows for task/goal, calendar/reminder, ownership/security, edge cases, responsive/accessibility checks.
   - Check: required flows work against the configured database without critical failures.

14. **Slice 13 — Completion Reports**
   - Deliver: phase completion, test, API, and known-issues reports.
   - Check: reports state what was verified, what was not, and any remaining blockers.

## Task Mapping
- Slice 0: tasks.md 0.1-0.5
- Slice 1: 1.1-1.22
- Slice 2: 2.1-2.4
- Slice 3: 3.1-3.5
- Slice 4: 4.1-4.9
- Slice 5: 5.1-5.4
- Slice 6: 6.1-6.8
- Slice 7: 7.1-7.7
- Slice 8: 8.1-8.5
- Slice 9: 9.1-9.8
- Slice 10: tasks.md 10.x
- Slice 11: tasks.md 11.x
- Slice 12: tasks.md 12.x
- Slice 13: tasks.md 13.x

## Definition of Done (per slice)
- Code + migration + tests + minimal UI feedback states.
- No secrets committed.
- `tasks.md` updated.
- Known issues recorded when deferred.
