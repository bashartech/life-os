# LifeOS Phase 1 API

The backend is a JSON REST API served from the Spring Boot application on port `8080`. The frontend calls the same endpoints through the Next.js `/api/*` rewrite.

## Interactive OpenAPI

- Swagger UI: `/swagger-ui.html`
- OpenAPI JSON: `/v3/api-docs`
- OpenAPI YAML: `/v3/api-docs.yaml`

The OpenAPI document is generated from Spring MVC routes and DTOs. It documents the session cookie on protected routes and the CSRF header on all write requests. This reference describes application-specific validation and behavior that is not inferable from the Java types alone.

## Authentication, cookies, and CSRF

The API uses a server-side session. Successful login sets the HttpOnly `LIFEOS_SESSION` cookie. The browser sends it automatically for same-origin requests. All endpoints below require an authenticated session except registration, login, and CSRF-token retrieval. Logout is authenticated.

Before every `POST`, `PUT`, `PATCH`, or `DELETE`, call `GET /api/auth/csrf`. It returns `{ "token": "…", "headerName": "X-XSRF-TOKEN" }` and sets the `XSRF-TOKEN` cookie. Send the returned token in `X-XSRF-TOKEN`; refresh the token after login if needed. This also applies to registration and login because CSRF protection is enabled for the whole application.

All dates/times are ISO-8601. Instants use UTC offsets (for example, `2026-12-15T10:30:00Z`); date-only fields use `YYYY-MM-DD`. UUIDs identify resources. Records are scoped to the signed-in user.

## Common errors

Errors use this envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": ["title: must not be blank"],
    "timestamp": "2026-12-15T10:30:00Z"
  }
}
```

Common status codes: `400` invalid request or validation, `401` unauthenticated/invalid credentials, `403` missing or invalid CSRF token, `404` missing or not-owned resource, `409` conflict (for example, duplicate category name or overlapping scheduled event), `500` unexpected server failure. A resource owned by another user is reported as `404` to avoid disclosing it.

## Endpoint reference

| Method and path | Auth | Request | Success response | Validation and behavior |
|---|---|---|---|---|
| `POST /api/auth/register` | Public + CSRF | `{name,email,password,timezone?}` | `201 UserResponse` | Name 1–100 chars, valid email up to 255 chars, password 8–128 chars, optional IANA timezone up to 100 chars. Duplicate email: `409`. |
| `POST /api/auth/login` | Public + CSRF | `{email,password}` | `200 UserResponse` + session cookie | Email must be valid; invalid credentials return `401`. |
| `POST /api/auth/logout` | Session + CSRF | No body | `200 {message}` | Invalidates the current session. |
| `GET /api/auth/csrf` | Public | No body | `{token,headerName}` | Also sets the readable CSRF cookie used by the frontend. |
| `GET /api/users/me` | Session | No body | `UserResponse` | Never returns password data. |
| `PUT /api/users/me` | Session + CSRF | `{name,timezone}` | `UserResponse` | Name 1–100 chars; timezone must be a valid IANA/Java `ZoneId`; email is immutable. |
| `PUT /api/users/me/password` | Session + CSRF | `{currentPassword,newPassword}` | `{message}` | Current password must match; new password 8–128 chars. |
| `GET /api/categories` | Session | No body | `CategoryResponse[]` | Lists only the current user's categories. |
| `POST /api/categories` | Session + CSRF | `{name,color?}` | `201 CategoryResponse` | Name 1–50 chars; color is a hex color or short token up to 20 chars. Duplicate user category: `409`. |
| `PUT /api/categories/{id}` | Session + CSRF | `{name,color?}` | `CategoryResponse` | Same validation and ownership rules as create. |
| `DELETE /api/categories/{id}` | Session + CSRF | No body | `204` | Deletes the category; its tasks remain and become uncategorized. |
| `GET /api/tasks` | Session | Query: `status`, `priority`, `categoryId`, `due`, `search`, `sort`, `direction`, `page`, `size` | `TaskListResponse` | `due`: `overdue`, `today`, `upcoming`, `no_due`; sort: `dueAt`, `priority`, `title`, `status`, `createdAt`, `updatedAt`; direction `asc`/`desc`; page starts at 0; size defaults 50, max 100. `today` uses the user's timezone. |
| `POST /api/tasks` | Session + CSRF | `{title,description?,priority?,status?,dueAt?,estimatedMinutes?,categoryId?}` | `201 TaskResponse` | Title required, max 200; description max 5000; estimated minutes positive; category must belong to user. Defaults: MEDIUM priority, PENDING status. |
| `GET /api/tasks/{id}` | Session | No body | `TaskResponse` | User-owned task only. |
| `PUT /api/tasks/{id}` | Session + CSRF | Same task body as create | `TaskResponse` | Same validation. Completing sets completion time; reopening clears it. Active recurrence root requires a due date. |
| `PATCH /api/tasks/{id}/status` | Session + CSRF | `{status}` | `TaskResponse` | Status is `PENDING`, `IN_PROGRESS`, `COMPLETED`, or `CANCELLED`; invalid transitions return `409`. |
| `DELETE /api/tasks/{id}` | Session + CSRF | No body | `204` | Deletes a normal task. A generated recurring occurrence is cancelled/skipped so the series remains intact. |
| `POST /api/tasks/{id}/recurrence` | Session + CSRF | Recurrence body below | `201 RecurrenceResponse` | Creates or returns the active series rule; task needs a due date. Generated occurrences are persisted. |
| `GET /api/tasks/{id}/recurrence` | Session | No body | `RecurrenceResponse` | Returns the task's rule. |
| `PUT /api/tasks/{id}/recurrence` | Session + CSRF | Recurrence body below | `RecurrenceResponse` | Updates the series and rebuilds future unedited occurrences. |
| `DELETE /api/tasks/{id}/recurrence` | Session + CSRF | No body | `204` | Cancels the series and future unedited occurrences. |
| `GET /api/dashboard` | Session | No body | `DashboardResponse` | Includes task totals, completed/open/overdue counts, tasks due today, upcoming appointments, active goals/progress, recent task activity, and upcoming reminders. |
| `GET /api/goals` | Session | No body | `GoalResponse[]` | Lists goals with milestones, linked tasks, and computed progress. |
| `POST /api/goals` | Session + CSRF | `{title,description?,category?,targetDate?,status?}` | `201 GoalResponse` | Title required, max 200; description max 5000; category max 100. |
| `GET /api/goals/{id}` | Session | No body | `GoalResponse` | User-owned goal only. |
| `PUT /api/goals/{id}` | Session + CSRF | Same goal body as create | `GoalResponse` | Same validation. |
| `DELETE /api/goals/{id}` | Session + CSRF | No body | `204` | Removes the goal and its milestones/task links. Tasks remain. |
| `POST /api/goals/{id}/milestones` | Session + CSRF | `{title,description?,dueDate?,status?}` | `201 MilestoneResponse` | Title required, max 200; description max 5000. |
| `GET /api/goals/{id}/milestones` | Session | No body | `MilestoneResponse[]` | Lists milestones for an owned goal. |
| `PATCH /api/goals/{id}/milestones/{milestoneId}` | Session + CSRF | Any of `{title?,description?,dueDate?,status?}` | `MilestoneResponse` | Title max 200; description max 5000. |
| `POST /api/goals/{id}/tasks` | Session + CSRF | `{taskId}` | `GoalResponse` | Task and goal must belong to user; duplicate links are rejected as conflicts. |
| `DELETE /api/goals/{id}/tasks/{taskId}` | Session + CSRF | No body | `204` | Removes the link only. |
| `GET /api/calendar/events` | Session | Optional `from`, `to` instants | `CalendarEventResponse[]` | Provide both or neither; `from` must be before `to`. If omitted, reads from now through one year. Recurrences in the requested range are materialized. |
| `POST /api/calendar/events` | Session + CSRF | `{title,description?,startAt,endAt,eventType,location?,status?}` | `201 CalendarEventResponse` | Title required, max 200; description max 5000; location max 255; end must be after start. Scheduled overlap returns `409`. `eventType`: `APPOINTMENT` or `EVENT`. |
| `GET /api/calendar/events/{id}` | Session | No body | `CalendarEventResponse` | User-owned event only. |
| `PUT /api/calendar/events/{id}` | Session + CSRF | Same event body as create | `CalendarEventResponse` | Same validation and conflict rule. |
| `PATCH /api/calendar/events/{id}/status` | Session + CSRF | `{status}` | `CalendarEventResponse` | Status `SCHEDULED` or `CANCELLED`. |
| `DELETE /api/calendar/events/{id}` | Session + CSRF | No body | `204` | Deletes an event or skips a generated occurrence. |
| `POST /api/calendar/events/{id}/recurrence` | Session + CSRF | Recurrence body below | `201 RecurrenceResponse` | Creates or returns an active event series. Conflicting scheduled occurrences are skipped. |
| `GET /api/calendar/events/{id}/recurrence` | Session | No body | `RecurrenceResponse` | Returns the event's rule. |
| `PUT /api/calendar/events/{id}/recurrence` | Session + CSRF | Recurrence body below | `RecurrenceResponse` | Updates the series and rebuilds future occurrences. |
| `DELETE /api/calendar/events/{id}/recurrence` | Session + CSRF | No body | `204` | Cancels the series and its future occurrences/reminders. |
| `GET /api/reminders` | Session | No body | `ReminderResponse[]` | Lists the current user's reminders. |
| `POST /api/reminders` | Session + CSRF | `{type,taskId?,eventId?,scheduledAt?,leadMinutes?}` | `201 ReminderResponse` | Types: `TASK_DEADLINE`, `OVERDUE`, `APPOINTMENT`, `CUSTOM`; linked resources must belong to user; custom requires `scheduledAt`; lead minutes 0–525600. |
| `PUT /api/reminders/{id}` | Session + CSRF | Same reminder body as create | `ReminderResponse` | Sent/cancelled reminders cannot be edited; failed reminders can be retried by editing. |
| `DELETE /api/reminders/{id}` | Session + CSRF | No body | `204` | Cancels the reminder; deleting a recurring template cancels its unsent copies. |
| `GET /api/notifications` | Session | No body | `NotificationResponse[]` | Returns up to 100 newest notifications. |
| `GET /api/notifications/unread-count` | Session | No body | `{count}` | Current user's unread count. |
| `PATCH /api/notifications/{id}` | Session + CSRF | `{read:boolean}` | `NotificationResponse` | Sets or clears `readAt`; user-owned notification only. |

Recurrence body:

```json
{
  "frequency": "WEEKLY",
  "interval": 1,
  "daysOfWeek": ["MONDAY", "WEDNESDAY", "FRIDAY"],
  "endDate": "2027-03-01",
  "timezone": "Asia/Karachi"
}
```

`frequency` is `DAILY`, `WEEKLY`, or `MONTHLY`; interval is 1–365; weekdays are only accepted for weekly rules; timezone must be a valid IANA zone up to 80 chars. `endDate` is inclusive and optional. Occurrences preserve the local wall-clock time across daylight-saving changes.

### Common response shapes

- `UserResponse`: `id`, `name`, `email`, `timezone`, `createdAt`, `updatedAt`.
- `CategoryResponse`: `id`, `name`, `color`, `createdAt`, `updatedAt`.
- `TaskResponse`: task fields plus category name/id, completion and audit timestamps, and recurrence root/occurrence metadata. `TaskListResponse` wraps `items`, `page`, `size`, `totalItems`, and `totalPages`.
- `GoalResponse`: goal fields, milestones, linked tasks, and `progressPercent`.
- `CalendarEventResponse`: event fields and recurrence root/occurrence metadata.
- `ReminderResponse`: reminder fields, linked task/event summaries, schedule, status, and timestamps.
- `NotificationResponse`: `id`, `reminderId`, `title`, `message`, `type`, `readAt`, `createdAt`.

## Verification notes

The OpenAPI JSON and Swagger UI are generated at runtime from the same Spring MVC controller mappings used by the API. Keep this endpoint reference aligned when controller routes, validation constraints, or status rules change. Neon/PostgreSQL verification requires the configured test branch and is not performed automatically by the H2 test profile.
