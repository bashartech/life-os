# LIFEOS — PLAN 1
## Phase 1: Foundation — Personal Management System

### 1. Project Objective

Build the foundation of LifeOS, an intelligent personal life-management platform.

In this phase, we will develop all essential personal management features without depending on AI.

The system should allow users to:
- Manage daily tasks and responsibilities.
- Create and track long-term goals.
- Divide goals into milestones.
- Connect tasks with goals.
- Manage daily, weekly, and monthly schedules.
- Create and manage appointments.
- Receive automated notifications and reminders.
- Monitor personal productivity through a dashboard.

The application must be fully functional, with persistent database storage, proper authentication, authorization, and validation.

### 2. Technology Stack

Frontend:
- Next.js
- TypeScript
- Tailwind CSS
- Shadcn UI
- React Hook Form
- Zod for frontend validation
- A suitable calendar component

Backend:
- Java
- Spring Boot
- Spring Security
- Spring Data JPA
- Hibernate
- Bean Validation
- REST APIs

Database:
- PostgreSQL

Background processing:
- Spring Scheduling

Development and testing:
- JUnit 5
- Mockito
- Spring Boot Test
- Testcontainers
- Vitest or Jest
- React Testing Library
- Playwright
- Postman or Bruno

Infrastructure:
- Git and GitHub
- Environment variables

### 3. Initial Context Gathering and Delegation

Before writing any code, the AI coding agent must perform the following activities.

#### Step 1: Inspect the existing project

Determine:
- Whether a frontend repository already exists.
- Whether a backend repository already exists.
- Whether PostgreSQL is configured.
- Whether Docker is available.
- Whether authentication already exists.
- Whether there are existing components or reusable utilities.
- Whether any dependencies are already installed.

Do not overwrite existing work without understanding it.

#### Step 2: Understand the product requirements

Create a document named:

`docs/PROJECT_CONTEXT.md`

It must describe:
- What LifeOS is.
- Who the application is designed for.
- What problems it solves.
- What the user should be able to accomplish.
- All features included in Phase 1.
- Features intentionally excluded from Phase 1.
- The expected behavior of every feature.
- How the features depend on each other.

#### Step 3: Establish feature requirements

Create:

`docs/PHASE_1_REQUIREMENTS.md`

For every feature, document:
- Feature name.
- Purpose.
- User interaction.
- Required inputs.
- Expected outputs.
- Business rules.
- Validation rules.
- Database requirements.
- API requirements.
- Error scenarios.
- Acceptance criteria.

Do not implement unclear requirements based on assumptions. Record assumptions and resolve important ambiguities before implementation.

#### Step 4: Delegate development responsibilities

Divide the development into logical workstreams:

1. Architecture and database design.
2. Backend authentication and user management.
3. Backend task and goal management.
4. Backend calendar and appointment management.
5. Notifications and reminders.
6. Frontend application and dashboard.
7. Frontend task, goal, and calendar interfaces.
8. Integration testing and quality assurance.

If multiple coding agents are available, delegate independent workstreams with explicit contracts. Otherwise, execute them sequentially in the same agent.

The architecture and API contracts must be agreed upon before parallel implementation.

### 4. Architecture and Database Planning

Create:

`docs/ARCHITECTURE.md`

Use a modular monolithic architecture.

Frontend communicates with the Spring Boot backend through REST APIs.

Spring Boot communicates with PostgreSQL.

Spring Scheduling handles recurring reminder checks.

Recommended modules:

- auth
- users
- tasks
- categories
- goals
- milestones
- calendar
- appointments
- notifications
- dashboard
- common

#### Database design

Create the following entities.

**users**
- id
- name
- email
- password_hash
- timezone
- created_at
- updated_at

**categories**
- id
- user_id
- name
- color
- created_at

**tasks**
- id
- user_id
- category_id
- title
- description
- priority
- status
- due_at
- estimated_minutes
- completed_at
- created_at
- updated_at

**goals**
- id
- user_id
- title
- description
- category
- target_date
- status
- created_at
- updated_at

**milestones**
- id
- goal_id
- title
- description
- due_date
- status
- completed_at

**goal_tasks**
- id
- goal_id
- task_id

**calendar_events**
- id
- user_id
- title
- description
- start_at
- end_at
- event_type
- location
- status
- created_at

**reminders**
- id
- user_id
- task_id (nullable)
- event_id (nullable)
- scheduled_at
- status
- sent_at
- created_at

**notifications**
- id
- user_id
- title
- message
- notification_type
- read_at
- created_at

**recurrence_rules**
- id
- user_id
- task_id (nullable)
- event_id (nullable)
- frequency
- interval
- days_of_week
- end_date
- timezone

The final schema must use appropriate PostgreSQL data types, foreign keys, unique constraints, indexes, and timestamps.

Use UUID identifiers where appropriate.

All personal records must be associated with their owner.

A user must never be able to access another user's tasks, goals, appointments, or notifications.

Use database migrations with Flyway or Liquibase. Do not rely on Hibernate automatic schema creation in production.

#### Important relationships

- One user has many tasks.
- One user has many goals.
- One goal has many milestones.
- Goals and tasks have a many-to-many relationship.
- One user has many calendar events.
- Tasks and calendar events can have reminders.
- One user has many notifications.

Document the ER diagram before implementing repositories.

### 5. Test-First Development Strategy

Before implementing each feature, create its tests.

For every backend feature:

1. Define expected behavior.
2. Write unit tests.
3. Write repository tests.
4. Write API integration tests.
5. Run the tests and confirm that the expected behavior is not yet implemented.
6. Implement the feature.
7. Run the same tests.
8. Fix failures.
9. Add additional edge-case tests.
10. Confirm that existing tests still pass.

For frontend features:

1. Define expected UI behavior.
2. Write component tests.
3. Write form validation tests.
4. Write interaction tests.
5. Implement the components.
6. Run tests.
7. Verify responsiveness and accessibility.

Never weaken a test simply to make the implementation pass.

### 6. Feature Implementation — Step by Step

#### Feature 1: Authentication and User Management

Goal: Allow users to create accounts and securely access their personal LifeOS workspace.

Required functionality:

- User registration.
- Login.
- Logout.
- Password hashing.
- Secure session management.
- Authentication middleware.
- Protected routes.
- User profile management.
- Update personal information.
- Change password.
- Account settings.
- Timezone preferences.

Implementation:

1. Design the user entity.
2. Write authentication tests.
3. Configure Spring Security.
4. Implement registration and login services.
5. Implement secure password hashing.
6. Configure an appropriate authentication mechanism, such as secure HttpOnly cookie-based sessions.
7. Create authentication endpoints.
8. Implement frontend registration and login pages.
9. Add protected frontend routes.
10. Test unauthorized and cross-user access.

Required APIs:

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/users/me
- PUT /api/users/me
- PUT /api/users/me/password

Acceptance criteria:
- Users can register and log in.
- Invalid credentials are rejected.
- Passwords are never stored as plain text.
- Protected APIs reject unauthenticated requests.
- Users cannot access another user's data.

#### Feature 2: Personal Dashboard

Goal: Provide one central place where users can understand their current responsibilities.

Dashboard information:

- Total tasks.
- Completed tasks.
- Pending tasks.
- Overdue tasks.
- Tasks due today.
- Upcoming appointments.
- Active goals.
- Goal progress.
- Recent activities.
- Upcoming reminders.

Implementation:

1. Design dashboard response DTOs.
2. Write tests for dashboard calculations.
3. Implement dashboard service.
4. Query user-specific information from PostgreSQL.
5. Create the dashboard API.
6. Build dashboard cards.
7. Build today's task section.
8. Build upcoming appointments section.
9. Build goal progress section.
10. Add loading, empty, and error states.

API:

GET /api/dashboard

Acceptance criteria:
- Dashboard values reflect actual database records.
- Counts are calculated correctly.
- Users only see their own information.
- Dashboard works for both new and existing users.

#### Feature 3: Task Management

Goal: Allow users to organize everyday responsibilities.

Task functionality:

- Create tasks.
- Edit tasks.
- Delete tasks.
- View task details.
- Set priority.
- Set deadline.
- Set estimated duration.
- Assign categories.
- Mark tasks complete.
- Reopen completed tasks.
- Filter and search tasks.
- Sort by deadline and priority.
- Support recurring tasks.

Task priorities:
- LOW
- MEDIUM
- HIGH
- URGENT

Task statuses:
- PENDING
- IN_PROGRESS
- COMPLETED
- CANCELLED

Implementation:

1. Define task requirements and business rules.
2. Create task entity and migration.
3. Write service and repository tests.
4. Implement task CRUD operations.
5. Implement validation.
6. Implement authorization.
7. Create task APIs.
8. Build task creation form.
9. Build task list and detail views.
10. Implement filtering, searching, and sorting.
11. Implement task status transitions.
12. Test all operations.

APIs:

- POST /api/tasks
- GET /api/tasks
- GET /api/tasks/{id}
- PUT /api/tasks/{id}
- PATCH /api/tasks/{id}/status
- DELETE /api/tasks/{id}

Acceptance criteria:
- Tasks are saved permanently.
- Task filters work correctly.
- Invalid deadlines and durations are rejected.
- Task ownership is enforced.
- Completed tasks update dashboard calculations.

#### Feature 4: Categories

Goal: Organize activities by personal context.

Default categories can include:
- Work
- University
- Personal
- Health
- Learning
- Projects
- Finance

Allow users to create, edit, and delete custom categories.

Implementation:
1. Create category entity.
2. Define category validation.
3. Write tests.
4. Implement CRUD APIs.
5. Build category management UI.
6. Integrate categories into task creation and filtering.

Acceptance criteria:
- Users can manage their own categories.
- Tasks can be assigned to categories.
- Deleting a category does not unexpectedly delete its tasks.

#### Feature 5: Goal Management

Goal: Help users manage long-term objectives.

Functionality:

- Create goals.
- Set descriptions.
- Select goal categories.
- Set target dates.
- Set goal status.
- Add milestones.
- Connect tasks to goals.
- Track progress.
- View completed goals.
- Edit and archive goals.

Goal statuses:
- NOT_STARTED
- IN_PROGRESS
- COMPLETED
- PAUSED
- CANCELLED

Implementation:

1. Define goal and milestone requirements.
2. Create entities and migrations.
3. Write tests for goal operations.
4. Implement goal services.
5. Implement milestone services.
6. Implement goal-task relationships.
7. Create APIs.
8. Build goal creation and editing interfaces.
9. Build milestone management.
10. Implement progress calculation.
11. Verify progress accuracy.

Goal progress should be based on a clearly defined calculation, such as completed linked tasks divided by total linked tasks. If no tasks are linked, use milestone completion or an explicitly defined manual progress method. Do not silently mix calculation methods.

APIs:

- POST /api/goals
- GET /api/goals
- GET /api/goals/{id}
- PUT /api/goals/{id}
- DELETE /api/goals/{id}
- POST /api/goals/{id}/milestones
- GET /api/goals/{id}/milestones
- POST /api/goals/{id}/tasks

Acceptance criteria:
- Users can manage goals and milestones.
- Tasks can be linked to goals.
- Progress calculations are accurate.
- Completing a linked task updates relevant progress.

#### Feature 6: Calendar and Appointment Management

Goal: Give users a unified calendar for managing their time.

Required functionality:

- Daily calendar.
- Weekly calendar.
- Monthly calendar.
- Create events.
- Edit events.
- Delete events.
- Appointments.
- Start and end times.
- Event descriptions.
- Locations.
- Event categories.
- Calendar conflict detection.
- Timezone-aware event handling.

Implementation:

1. Define event types and business rules.
2. Design database entity.
3. Write event validation tests.
4. Implement event CRUD services.
5. Implement timezone conversion.
6. Implement overlap detection.
7. Create calendar APIs.
8. Integrate a calendar UI library.
9. Build event creation and editing interfaces.
10. Test date and timezone edge cases.

APIs:

- POST /api/calendar/events
- GET /api/calendar/events
- GET /api/calendar/events/{id}
- PUT /api/calendar/events/{id}
- DELETE /api/calendar/events/{id}

Acceptance criteria:
- Events display at correct local times.
- Overlapping events are detected.
- Users can edit and cancel events.
- Calendar views display the correct events.

#### Feature 7: Recurring Tasks and Events

Goal: Allow users to create activities that repeat automatically.

Examples:
- Study every Monday.
- Exercise every day.
- Weekly project review.
- Monthly financial review.

Implementation:

1. Define supported recurrence patterns.
2. Write recurrence calculation tests.
3. Implement recurrence rules.
4. Generate occurrences safely.
5. Handle daylight-saving and timezone changes.
6. Prevent duplicate occurrences.
7. Support editing one occurrence or an entire series.
8. Support ending or cancelling a recurrence.

Acceptance criteria:
- Recurrences generate at correct times.
- No duplicate occurrences are created.
- Editing recurrence rules behaves predictably.

#### Feature 8: Notifications and Reminders

Goal: Notify users about upcoming responsibilities.

Required functionality:

- Task deadline reminders.
- Appointment reminders.
- Custom reminders.
- Overdue task notifications.
- In-app notification center.
- Read/unread status.
- Reminder cancellation.
- Recurring reminders.

Implementation:

1. Define reminder states.
2. Write tests for due reminder detection.
3. Implement reminder persistence.
4. Create a scheduled reminder processor.
5. Use transactional updates to prevent duplicate sends.
6. Implement notification creation.
7. Build notification UI.
8. Add polling or another appropriate delivery mechanism.
9. Test duplicate processing and application restarts.

Reminder states:
- PENDING
- PROCESSING
- SENT
- FAILED
- CANCELLED

Acceptance criteria:
- Reminders trigger at the correct time.
- Duplicate notifications are prevented.
- Failed notifications can be retried.
- Users can mark notifications as read.

### 7. Frontend Application Structure

Create a consistent and responsive interface.

Suggested pages:

- /login
- /register
- /dashboard
- /tasks
- /tasks/[id]
- /goals
- /goals/[id]
- /calendar
- /appointments
- /notifications
- /settings

Suggested components:

- Sidebar.
- Header.
- Dashboard cards.
- Task card.
- Task form.
- Goal card.
- Milestone list.
- Calendar view.
- Event form.
- Notification panel.
- Confirmation dialogs.
- Loading skeletons.
- Empty states.

Design requirements:

- Professional productivity-focused interface.
- Consistent typography and spacing.
- Responsive desktop and mobile layouts.
- Accessible forms and controls.
- Dark and light themes if included in scope.
- Proper feedback for successful and failed operations.

### 8. API Documentation

Use OpenAPI/Swagger.

Document:
- Every endpoint.
- HTTP method.
- Request body.
- Response structure.
- Authentication requirement.
- Validation rules.
- Error codes.

Use consistent response and error formats.

### 9. Final Testing and Verification

After implementation, perform the following verification.

Backend:
- Unit tests.
- Repository tests.
- Integration tests.
- Authentication tests.
- Authorization tests.
- Validation tests.
- Database migration tests.

Frontend:
- Component tests.
- Form validation tests.
- API integration tests.
- Responsive layout tests.
- User interaction tests.

End-to-end:
1. Register a new user.
2. Log in.
3. Create a task.
4. Create a category.
5. Create a long-term goal.
6. Add milestones.
7. Link tasks to the goal.
8. Complete a task.
9. Verify goal progress.
10. Create a calendar event.
11. Create a reminder.
12. Verify notification delivery.
13. Log out.
14. Log in again.
15. Confirm all data persists.
16. Verify that another user cannot access this user's data.

Also test:
- Invalid inputs.
- Empty data.
- Duplicate submissions.
- Network errors.
- Database failures.
- Timezone differences.
- Application restarts.

### 10. Final Verification and Completion Criteria

The AI agent must create:

- docs/PHASE_1_COMPLETION_REPORT.md
- docs/PHASE_1_TEST_REPORT.md
- docs/PHASE_1_API_DOCUMENTATION.md
- docs/PHASE_1_KNOWN_ISSUES.md

The report must include:
- Implemented features.
- Tests executed.
- Tests passed.
- Tests failed.
- Bugs discovered.
- Bugs fixed.
- Known limitations.
- Screens or workflows verified.
- Database migration status.
- Deployment status.

Do not claim completion while critical tests are failing.

### 11. Phase 1 Final Goal

Phase 1 is complete when LifeOS is a working personal management platform.

A user must be able to organize daily activities, create long-term goals, manage appointments, receive reminders, and monitor progress.

The entire foundation must work reliably without requiring AI.

Only after this verification should the project move to Phase 2.