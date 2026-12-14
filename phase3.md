# LIFEOS — PLAN 3
## Phase 3: Autonomous — Adaptive Life Management System

### 1. Project Objective

Extend the existing Phase 1 and Phase 2 applications with autonomous AI capabilities.

LifeOS should become a proactive personal management system.

It should continuously monitor relevant activities and identify situations requiring attention.

Examples:

- A user misses an important milestone.
- An appointment is added to the calendar.
- A new deadline arrives through Gmail.
- A task becomes overdue.
- A schedule becomes unrealistic.
- A user repeatedly fails to complete a particular type of task.
- A goal is falling behind its expected progress.

LifeOS should detect these situations, understand their impact, and recommend or perform appropriate actions.

The system must remain under user control.

### 2. Technology Requirements

Existing:
- Next.js.
- TypeScript.
- Java.
- Spring Boot.
- PostgreSQL.
- OpenAI SDK.

Additional:
- Redis.
- Redis-backed job processing.
- Spring Scheduling.
- Gmail API.
- Google OAuth 2.0.
- Web search provider.
- AI agent orchestration.
- Background workers.
- Monitoring and observability.

Use the existing Java/Spring Boot backend as the primary execution environment.

Do not introduce a second backend or a separate agent runtime unless there is a clearly documented technical reason.

### 3. Initial Context Gathering

Before implementation, inspect:

- Phase 1 completion report.
- Phase 2 completion report.
- Database schema and migrations.
- AI architecture.
- AI tool definitions.
- Existing context retrieval.
- Task and scheduling services.
- Notification service.
- User preferences and memories.
- Authentication and authorization.
- Existing test suites.

Create:

`docs/PHASE_3_REQUIREMENTS.md`

Document:
- Autonomous capabilities.
- Agent responsibilities.
- Available tools.
- Trigger conditions.
- Permission boundaries.
- Human approval requirements.
- Background processing requirements.
- Failure recovery.
- External integrations.
- Monitoring and audit requirements.

### 4. Multi-Agent Architecture

Goal: Introduce specialized agents with clearly defined responsibilities.

Recommended agents:

**1. Orchestrator Agent**

Responsibilities:
- Understand user requests.
- Identify the required capability.
- Delegate work to specialized agents.
- Coordinate agent results.
- Resolve conflicting recommendations.
- Return a unified result.

**2. Goal Agent**

Responsibilities:
- Analyze long-term goals.
- Monitor milestone progress.
- Identify delayed goals.
- Recommend roadmap changes.
- Suggest new milestones.

**3. Scheduling Agent**

Responsibilities:
- Analyze calendar availability.
- Identify scheduling conflicts.
- Recommend schedule changes.
- Reschedule approved tasks.
- Optimize daily and weekly plans.

**4. Research Agent**

Responsibilities:
- Research topics.
- Search the web.
- Evaluate relevant sources.
- Summarize findings.
- Recommend actions based on research.

**5. Progress Monitoring Agent**

Responsibilities:
- Analyze completed tasks.
- Detect missed deadlines.
- Monitor goal performance.
- Generate progress reports.
- Identify productivity patterns.

**6. Communication Agent**

Responsibilities:
- Analyze authorized email information.
- Extract appointments and deadlines.
- Prepare notifications.
- Prepare email drafts where requested.
- Report important incoming information.

### Implementation

1. Define agent responsibilities.
2. Create agent input and output schemas.
3. Write tests for every agent's expected behavior.
4. Define allowed tools for each agent.
5. Implement specialized agent services.
6. Implement orchestration logic.
7. Implement delegation and result validation.
8. Add timeouts and retry limits.
9. Add maximum agent execution steps.
10. Implement audit logging.
11. Build integration tests.
12. Verify that agents cannot exceed their permissions.

Do not create multiple agents simply to increase complexity.

Use specialized agents only where separate responsibilities genuinely improve reliability.

### 5. Tool and Permission Architecture

Agents must interact with LifeOS through controlled backend tools.

Example tools:

Task tools:
- get_tasks
- create_task
- update_task
- complete_task

Goal tools:
- get_goals
- get_goal_progress
- create_milestone
- update_milestone

Calendar tools:
- get_calendar_events
- get_available_slots
- create_calendar_event
- update_calendar_event

Research tools:
- search_web
- retrieve_research_sources

Notification tools:
- create_notification
- send_notification

Memory tools:
- retrieve_memory
- save_memory
- update_memory

Each tool must:
- Validate input.
- Check authenticated user identity.
- Enforce authorization.
- Validate business rules.
- Return structured results.
- Record important actions.

The AI must never execute arbitrary SQL or directly bypass service-layer validation.

Implement action permission levels:

**Level 1: Read-only**
- View tasks.
- View calendar.
- Retrieve memories.
- View goals.

**Level 2: Reversible internal actions**
- Create draft tasks.
- Generate proposed schedules.
- Prepare reminders.
- Create proposed milestones.

**Level 3: Consequential actions**
- Modify existing commitments.
- Reschedule appointments.
- Send emails.
- Cancel events.
- Perform external actions.

Level 3 actions require explicit user approval unless the user has configured a narrowly scoped, revocable automation permission.

### 6. Feature 1: Adaptive Scheduling Engine

Goal: Allow LifeOS to respond intelligently when the user's schedule changes.

Example:

The user planned:
- 9 AM: University assignment.
- 11 AM: Programming practice.
- 2 PM: Personal project.

An unexpected appointment takes place during the programming practice session.

LifeOS should:

1. Detect the calendar change.
2. Retrieve affected schedule entries.
3. Identify tasks that cannot be completed as planned.
4. Check deadlines.
5. Check task dependencies.
6. Retrieve available time slots.
7. Consider user preferences.
8. Generate alternative schedules.
9. Check conflicts and feasibility.
10. Present a proposed adjustment.
11. Obtain approval when required.
12. Update calendar records.
13. Notify the user.
14. Record the changes.

Implementation:

1. Define rescheduling rules.
2. Write tests for scheduling conflicts.
3. Build the schedule impact analysis service.
4. Implement alternative time-slot generation.
5. Integrate the Scheduling Agent.
6. Validate generated alternatives.
7. Implement approval workflows.
8. Implement transactional schedule updates.
9. Implement notifications.
10. Test concurrent calendar changes.

Important:
- Never delete an important appointment to make room for a task.
- Never move an event outside the user's permitted availability.
- Preserve deadlines and dependencies where possible.
- Clearly explain when no feasible schedule exists.

Acceptance criteria:
- Changed schedules are detected.
- Alternative schedules are realistic.
- Existing appointments are protected.
- Approved changes persist correctly.
- Rejected suggestions leave the original schedule unchanged.

### 7. Feature 2: Gmail Integration

Goal: Connect the user's Gmail account to LifeOS and identify useful information from emails.

Required capabilities:
- Connect Gmail.
- OAuth 2.0 authorization.
- Read authorized messages.
- Retrieve relevant message details.
- Extract deadlines.
- Identify appointment invitations.
- Identify important commitments.
- Suggest tasks.
- Prepare email summaries.

Implementation:

1. Review Gmail API requirements.
2. Configure a Google Cloud project.
3. Configure OAuth consent and required scopes.
4. Implement secure OAuth authorization.
5. Store refresh tokens securely.
6. Implement token renewal.
7. Implement Gmail message retrieval.
8. Write integration tests.
9. Extract relevant email information.
10. Pass selected content to the AI.
11. Identify deadlines and appointments.
12. Validate extracted dates.
13. Display proposed tasks and events.
14. Allow users to approve or reject them.
15. Save approved information.
16. Implement account disconnection and token revocation.

Suggested tables:

**connected_accounts**
- id
- user_id
- provider
- provider_account_id
- encrypted_access_token
- encrypted_refresh_token
- expires_at
- status
- created_at

**email_imports**
- id
- user_id
- provider_message_id
- subject
- extracted_information
- processing_status
- created_at

Acceptance criteria:
- Gmail connects successfully.
- Tokens are stored securely.
- Access follows the granted scopes.
- Duplicate emails are not processed repeatedly.
- Extracted dates are validated.
- No tasks or appointments are created without appropriate approval.

Use the minimum required Gmail scopes. Do not request permission to send emails unless the product actually needs that capability.

### 8. Feature 3: Automated Progress Monitoring

Goal: Monitor personal goals and identify when the user is falling behind.

Example:

Goal: Complete 20 programming lessons in one month.

Expected progress: 10 lessons after two weeks.

Actual progress: 5 lessons.

LifeOS identifies a delay and recommends adjusting the schedule.

Implementation:

1. Define progress metrics.
2. Write tests for expected versus actual progress.
3. Retrieve goal and milestone information.
4. Calculate progress using deterministic backend logic.
5. Identify overdue milestones.
6. Detect repeated missed tasks.
7. Send relevant information to the Progress Monitoring Agent.
8. Generate explanations.
9. Create recommendations.
10. Notify the user.
11. Allow approved adjustments.
12. Track whether recommendations improve progress.

Metrics:
- Goal completion percentage.
- Milestone completion.
- Tasks completed versus planned.
- Missed deadlines.
- Average completion time.
- Weekly activity.
- Schedule adherence.

Avoid interpreting a missed task as proof of low motivation or poor productivity. Recommendations should remain factual and considerate.

Acceptance criteria:
- Progress calculations are accurate.
- Missed milestones are detected.
- Recommendations refer to actual records.
- Users can correct inaccurate progress information.

### 9. Feature 4: Proactive Notifications

Goal: Allow LifeOS to notify users about important events without requiring them to open the application.

Examples:
- Upcoming appointments.
- Approaching deadlines.
- Overdue tasks.
- Roadmap delays.
- Important Gmail updates.
- Schedule changes.
- Daily briefings.

Implementation:

1. Define notification types and priorities.
2. Write tests for notification triggers.
3. Implement notification rules.
4. Configure Redis.
5. Implement background job processing.
6. Implement retry mechanisms.
7. Add notification delivery channels.
8. Implement user notification preferences.
9. Add deduplication.
10. Record delivery status.
11. Test failed jobs and application restarts.

Suggested channels:
- In-app notifications.
- Email notifications.
- Optional browser push notifications.

Redis should be used for background job coordination, not as the permanent source of truth for notifications.

Acceptance criteria:
- Jobs survive application restarts through durable job state.
- Duplicate notifications are prevented.
- Failed jobs can be retried safely.
- Users control notification preferences.

### 10. Feature 5: Automated Background Monitoring

Goal: Run scheduled checks without requiring users to ask the AI.

Required automated jobs:

**Every minute**
- Check reminders due for delivery.

**Every hour**
- Identify newly overdue tasks.
- Check pending notification jobs.

**Daily**
- Review goal progress.
- Detect missed milestones.
- Generate daily briefing data.
- Identify tasks requiring attention.

**Weekly**
- Generate weekly progress summaries.
- Review completed and incomplete activities.
- Identify recurring scheduling problems.
- Recommend roadmap adjustments.

Implementation:

1. Define every scheduled job.
2. Define execution frequency.
3. Write tests for each job.
4. Implement Spring Scheduling triggers.
5. Add Redis-backed processing.
6. Implement job status tracking.
7. Implement retry and dead-letter handling.
8. Prevent duplicate execution.
9. Add execution logs and metrics.
10. Test failures and recovery.

Suggested table:

**background_jobs**
- id
- user_id
- job_type
- status
- scheduled_at
- started_at
- completed_at
- retry_count
- error_message

Acceptance criteria:
- Jobs execute at the correct intervals.
- Failed jobs are observable.
- Duplicate processing is controlled.
- One user's job never processes another user's data.

### 11. Feature 6: Daily AI Briefing

Goal: Give users a personalized overview of their day.

Example briefing:

"Good morning! You have five tasks scheduled today and two upcoming appointments.

Your highest-priority task is completing your university assignment.

Your career roadmap has one approaching milestone.

You have approximately three hours of available time.

I recommend completing your assignment first and using the afternoon for your project."

Implementation:

1. Define briefing data requirements.
2. Write tests for briefing calculations.
3. Retrieve daily tasks.
4. Retrieve appointments.
5. Retrieve available time.
6. Retrieve active goal progress.
7. Retrieve relevant user memories.
8. Generate structured briefing information.
9. Validate all referenced dates and tasks.
10. Generate the AI summary.
11. Save the briefing.
12. Display it on the dashboard.
13. Deliver it through the user's preferred notification channel.

Suggested table:

**daily_briefings**
- id
- user_id
- briefing_date
- summary
- recommendations
- status
- generated_at

Acceptance criteria:
- Briefings use actual user data.
- Recommendations are actionable.
- No fictional tasks or appointments appear.
- Briefings are generated in the user's timezone.

### 12. Feature 7: Intelligent Life Adaptation

Goal: Allow LifeOS to identify patterns and recommend improvements to the user's plans.

Examples:

- The user consistently misses evening study sessions.
- Morning sessions have higher completion rates.
- Several tasks are repeatedly postponed.
- A roadmap deadline is unrealistic.
- The user's available hours have changed.

Implementation:

1. Define the patterns worth monitoring.
2. Write tests for pattern detection.
3. Collect relevant historical activity data.
4. Calculate measurable trends.
5. Identify significant changes.
6. Ask the AI to explain possible implications.
7. Generate improvement recommendations.
8. Present recommendations to the user.
9. Apply only approved changes.
10. Monitor outcomes.

The system must distinguish observed facts from AI hypotheses.

For example:
- Fact: The user completed more tasks in the morning during the last four weeks.
- Recommendation: Consider scheduling difficult tasks in the morning.

Do not claim to know the user's motivation or personal circumstances from activity data alone.

### 13. Feature 8: Agent Audit and Approval System

Goal: Make autonomous operations transparent and controllable.

Create an audit record for every important agent action.

Suggested table:

**agent_action_logs**
- id
- user_id
- agent_name
- action_type
- input_summary
- proposed_action
- execution_status
- approval_status
- created_at
- executed_at

Suggested statuses:
- PROPOSED
- AWAITING_APPROVAL
- APPROVED
- REJECTED
- EXECUTED
- FAILED
- CANCELLED

Implementation:

1. Define action lifecycle.
2. Write tests for approval and rejection.
3. Implement approval records.
4. Implement action validation.
5. Implement transactional execution.
6. Implement audit logging.
7. Build approval interface.
8. Allow users to inspect action history.
9. Allow users to revoke automation permissions.
10. Test unauthorized execution attempts.

Acceptance criteria:
- Important actions are auditable.
- Approval is enforced.
- Rejected actions are never executed.
- Users can see what the agents did and why.

### 14. Agent Scheduling and Coordination

Define how agents communicate.

Example workflow:

User changes an appointment.

1. Calendar event service saves the change.
2. An event notification is generated.
3. Scheduling Agent receives the relevant change.
4. It identifies conflicting tasks.
5. Goal Agent checks relevant deadlines and milestones if needed.
6. Scheduling Agent generates alternatives.
7. Orchestrator combines results.
8. User receives the proposed schedule.
9. User approves.
10. Backend executes the changes.
11. Audit log records the result.

Use event-driven communication where practical.

Avoid making every agent call every other agent. The Orchestrator should coordinate only the agents required for the task.

### 15. Security and Reliability

Implement:
- OAuth token encryption.
- Secure secret management.
- Minimum external API scopes.
- User-level authorization.
- Tool-level permissions.
- Approval workflows.
- Rate limiting.
- Agent execution limits.
- Timeout handling.
- Retry policies.
- Audit logs.
- Background job monitoring.
- External API failure handling.
- Data retention policies.

Test:
- Expired Gmail tokens.
- Revoked Gmail access.
- AI provider downtime.
- Redis downtime.
- Duplicate events.
- Failed background jobs.
- Concurrent schedule changes.
- Unauthorized agent actions.

### 16. Final Testing and Verification

Perform integration testing across the entire application.

Scenario 1: New commitment arrives.

1. Receive an authorized Gmail message.
2. Extract a potential appointment.
3. Validate the date and time.
4. Present a proposal.
5. Obtain approval.
6. Save the appointment.
7. Check for scheduling conflicts.
8. Verify calendar display.

Scenario 2: Schedule changes.

1. Modify an appointment.
2. Detect affected tasks.
3. Generate alternative schedules.
4. Verify deadlines and availability.
5. Present alternatives.
6. Approve a proposal.
7. Save the new schedule.
8. Verify the original data and audit history.

Scenario 3: Goal falls behind.

1. Create a goal.
2. Add milestones and tasks.
3. Simulate missed tasks.
4. Run progress monitoring.
5. Verify progress calculations.
6. Generate a recommendation.
7. Approve a roadmap adjustment.
8. Verify updated milestones.

Scenario 4: Daily briefing.

1. Create realistic user data.
2. Run the briefing job.
3. Verify retrieved tasks.
4. Verify appointments.
5. Verify available time.
6. Generate AI briefing.
7. Verify factual accuracy.
8. Display the briefing.

Scenario 5: Agent security.

1. Attempt to access another user's task.
2. Attempt an unauthorized calendar update.
3. Attempt to send an email without permission.
4. Attempt to execute a rejected action.
5. Verify that every attempt is blocked.

### 17. Completion Documentation

Create:

- docs/PHASE_3_COMPLETION_REPORT.md
- docs/PHASE_3_TEST_REPORT.md
- docs/MULTI_AGENT_ARCHITECTURE.md
- docs/AUTOMATION_WORKFLOWS.md
- docs/GMAIL_INTEGRATION.md
- docs/SECURITY_AND_PERMISSIONS.md
- docs/OPERATIONS_AND_MONITORING.md

Document:
- Implemented agents.
- Agent responsibilities.
- Available tools.
- Workflow diagrams.
- Approval policies.
- Gmail authorization.
- Background jobs.
- Failure recovery.
- Test results.
- Security results.
- Known limitations.

### 18. Phase 3 Final Goal

Phase 3 is complete when LifeOS can proactively monitor the user's activities, identify important changes, coordinate specialized AI agents, suggest improvements, and execute authorized actions.

It should be able to adapt schedules, identify missed milestones, extract useful information from Gmail, generate daily briefings, and monitor progress.

All actions must remain secure, auditable, and under user control.