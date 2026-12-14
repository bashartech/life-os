# LIFEOS — PLAN 2
## Phase 2: Intelligence — AI Personal Assistant

### 1. Project Objective

Extend the completed Phase 1 application with AI capabilities.

The objective is to make LifeOS understand the user's goals, preferences, existing responsibilities, calendar, and available time.

The AI must be able to convert natural-language requests into structured and actionable information.

Examples:

- "I want to become a software engineer in 12 months. Create a roadmap."
- "Plan my day based on my pending tasks."
- "Which tasks should I complete first?"
- "I have only three hours available today. What should I work on?"
- "Research the skills required for my career goal."
- "Review my progress and suggest improvements."

The AI must not operate as an isolated chatbot. It must work with the actual user data stored in LifeOS.

### 2. Required Technology

Existing stack:
- Next.js
- TypeScript
- Java
- Spring Boot
- PostgreSQL

AI:
- OpenAI SDK.
- Structured outputs.
- Tool/function calling.
- Model-based reasoning.
- Embeddings for semantic retrieval when needed.

Additional infrastructure:
- Redis for caching and background jobs when needed.
- pgvector for semantic memory retrieval, if justified.
- Web search provider.
- AI request logging and monitoring.

Use a maintained Java-compatible OpenAI SDK or a well-defined HTTP client integration. Keep provider-specific code behind an AI service interface.

### 3. Initial Context Gathering

Before implementation, the coding agent must understand the completed Phase 1 system.

#### Step 1: Inspect the current codebase

Read:
- PROJECT_CONTEXT.md
- ARCHITECTURE.md
- Phase 1 requirements.
- Phase 1 completion report.
- Database schema.
- Entity relationships.
- REST API documentation.
- Authentication and authorization logic.
- Task, goal, calendar, and notification services.
- Existing tests.

Do not recreate features that already exist.

#### Step 2: Understand the AI requirements

Create:

`docs/PHASE_2_REQUIREMENTS.md`

Define:
- What the AI assistant is responsible for.
- Which user information it can access.
- Which backend operations it can call.
- Which decisions it can recommend.
- Which actions require user approval.
- How AI responses are validated.
- How context is retrieved.
- How conversation history is stored.
- How errors and incomplete responses are handled.

#### Step 3: Define AI boundaries

The AI must not:
- Access another user's records.
- Execute arbitrary SQL.
- Modify database records without authorized backend tools.
- Invent deadlines or appointments.
- Treat generated recommendations as confirmed commitments.
- Automatically create large roadmaps without user approval.
- Expose private user data in model logs.

Spring Boot remains responsible for business rules, authorization, persistence, and execution.

### 4. AI Architecture

Create a dedicated AI module.

Suggested structure:

ai/
- config/
- providers/
- chat/
- prompts/
- context/
- roadmap/
- prioritization/
- scheduling/
- research/
- memory/
- tools/
- validation/

Separate the following responsibilities:

1. AI provider service.
2. Prompt management.
3. Context retrieval.
4. Tool execution.
5. Structured response validation.
6. AI conversation management.
7. AI output persistence.

Create reusable services rather than writing separate OpenAI API integrations for every feature.

### 5. Feature 1: AI Assistant and Conversation Interface

Goal: Allow users to interact with LifeOS using natural language.

Examples:
- "Show my pending tasks."
- "What appointments do I have tomorrow?"
- "Create a learning goal."
- "Help me organize my week."
- "Explain why I am behind my roadmap."

Implementation:

1. Define conversation and message data models.
2. Write tests for conversation ownership and message persistence.
3. Configure the AI provider.
4. Implement AI request and response services.
5. Create conversation APIs.
6. Build the AI chat interface.
7. Add conversation history.
8. Implement context retrieval.
9. Add loading and error handling.
10. Test conversation persistence.

Suggested tables:

**ai_conversations**
- id
- user_id
- title
- created_at
- updated_at

**ai_messages**
- id
- conversation_id
- role
- content
- message_type
- created_at

APIs:
- POST /api/ai/conversations
- GET /api/ai/conversations
- GET /api/ai/conversations/{id}
- POST /api/ai/conversations/{id}/messages

Acceptance criteria:
- Conversations persist.
- Users can reopen previous conversations.
- AI responses use relevant LifeOS context.
- Conversation access is user-specific.

### 6. Feature 2: AI-Powered Roadmap Generation

Goal: Convert long-term goals into detailed, structured roadmaps.

Example request:

"I want to become a Forward Deployed Engineer within 12 months. I can study 15 hours per week. Create a realistic roadmap."

Required input context:
- Goal description.
- Current knowledge and experience.
- Existing skills.
- Target completion date.
- Weekly available hours.
- Preferred learning style.
- Existing commitments.
- Relevant user memories.

Implementation:

1. Define roadmap requirements.
2. Create the roadmap data model.
3. Define the expected AI output schema.
4. Write tests for valid and invalid roadmap outputs.
5. Design the system prompt.
6. Implement context retrieval.
7. Send structured information to the AI.
8. Generate the roadmap.
9. Validate the response against the schema.
10. Check milestone and task consistency.
11. Present the roadmap to the user.
12. Allow editing and approval.
13. Save approved roadmaps.
14. Generate milestones and tasks from approved content.
15. Verify all generated records.

Suggested tables:

**roadmaps**
- id
- user_id
- goal_id
- title
- description
- target_date
- status
- created_at

**roadmap_phases**
- id
- roadmap_id
- title
- description
- sequence_number
- start_date
- end_date

**roadmap_milestones**
- id
- phase_id
- title
- description
- due_date
- status

Roadmap generation output should include:

- Overall objective.
- Required skills.
- Learning phases.
- Milestones.
- Tasks.
- Estimated durations.
- Dependencies.
- Suggested deadlines.
- Completion criteria.

The system must identify unrealistic plans and ask for clarification or offer alternatives.

Acceptance criteria:
- Roadmaps are structured and valid.
- Deadlines are internally consistent.
- Weekly workload respects the user's availability.
- Users approve roadmaps before their tasks are created.
- Generated records are linked to the correct goal.

### 7. Feature 3: AI Task Prioritization

Goal: Help users determine which responsibilities deserve attention first.

Input context:
- Pending tasks.
- Priority levels.
- Deadlines.
- Estimated durations.
- Goal relationships.
- Task dependencies.
- Calendar commitments.
- Available time.

Implementation:

1. Define prioritization rules.
2. Create a task scoring model.
3. Write tests for deadline and priority calculations.
4. Retrieve user-specific tasks.
5. Calculate deterministic urgency indicators.
6. Send relevant context to the AI.
7. Generate explanations and recommendations.
8. Validate recommendations against actual tasks.
9. Display ranked tasks.
10. Allow the user to accept or dismiss recommendations.

Use a combination of deterministic scoring and AI reasoning.

For example, a task with an approaching deadline should not be ranked below an optional task merely because the AI generated a convincing explanation.

Acceptance criteria:
- Every recommendation references a real task.
- Priorities respect deadlines and business rules.
- AI explanations are understandable.
- The system never silently changes user-assigned priorities.

### 8. Feature 4: Intelligent AI Scheduling

Goal: Create realistic daily and weekly schedules.

Example:

"Plan my day. I have six pending tasks and four available hours."

Required context:
- Tasks.
- Estimated durations.
- Deadlines.
- Priorities.
- Calendar events.
- Available working hours.
- User preferences.
- Existing commitments.

Implementation:

1. Define scheduling constraints.
2. Write tests for time-slot calculations.
3. Build an availability calculation service.
4. Implement conflict detection.
5. Implement task-duration matching.
6. Retrieve the user's priorities and preferences.
7. Send feasible scheduling options to the AI.
8. Validate the generated schedule.
9. Check for overlaps and deadline violations.
10. Display the proposed schedule.
11. Allow the user to edit and approve it.
12. Save approved calendar entries.
13. Verify that the saved calendar matches the approved proposal.

Scheduling must be handled through a combination of deterministic algorithms and AI recommendations.

The AI should not independently invent free time.

Acceptance criteria:
- No conflicting schedule entries.
- Only available slots are proposed.
- Task durations are respected.
- User-approved schedules are saved correctly.
- Unavailable schedules produce a clear explanation.

### 9. Feature 5: Contextual Memory

Goal: Allow LifeOS to retain useful information about the user's preferences, routines, and ongoing plans.

Example:

User: "I am more productive in the morning. Schedule difficult learning tasks before noon whenever possible."

LifeOS should store this as a scheduling preference.

Memory categories:
- Preferences.
- Daily routines.
- Work habits.
- Learning preferences.
- Long-term context.
- Planning constraints.

Implementation:

1. Define memory requirements.
2. Design the memory entity.
3. Write tests for memory ownership and retrieval.
4. Implement memory creation and updating.
5. Implement memory categorization.
6. Extract potential memories from conversations.
7. Ask for confirmation when information is ambiguous or consequential.
8. Retrieve relevant memories during AI requests.
9. Build memory management UI.
10. Allow users to review, edit, and delete memories.

Suggested table:

**user_memories**
- id
- user_id
- content
- category
- importance
- source
- status
- created_at
- updated_at

Optional semantic memory:
- Generate embeddings.
- Store embeddings using pgvector.
- Retrieve semantically relevant memories.
- Filter results by user ID and access permissions.

Do not store every chat message as permanent memory.

Distinguish conversation history from long-term user memory.

Acceptance criteria:
- Relevant memories are retrieved.
- Irrelevant memories are not unnecessarily included.
- Memory belongs to the correct user.
- Users can manage stored information.
- Sensitive information is not retained without a clear requirement and appropriate consent.

### 10. Feature 6: AI Web Research Assistant

Goal: Let users research goals, skills, opportunities, and other topics through LifeOS.

Example:

"Research the skills required for Forward Deployed Engineer jobs and tell me which skills I should learn first."

Implementation:

1. Select a web search provider.
2. Define the research workflow.
3. Write tests for search failures and missing results.
4. Implement the search integration.
5. Retrieve search results.
6. Extract titles, URLs, dates, and snippets.
7. Send relevant sources to the AI.
8. Generate a structured summary.
9. Require source references for factual claims.
10. Display research findings.
11. Allow users to save research.
12. Allow approved findings to become goals or tasks.

Suggested table:

**research_sessions**
- id
- user_id
- query
- summary
- status
- created_at

**research_sources**
- id
- research_session_id
- title
- url
- source_date
- relevance

Acceptance criteria:
- Research uses actual retrieved sources.
- Sources are displayed.
- Unsupported claims are not presented as verified facts.
- Search failures are handled gracefully.
- Users can save and revisit research.

### 11. AI Context Management

Goal: Provide the AI with the correct information for each request.

Build a context retrieval service.

For a scheduling request, retrieve:
- Relevant tasks.
- Calendar events.
- Available hours.
- Scheduling preferences.
- Important deadlines.

For a roadmap request, retrieve:
- Existing goals.
- User experience.
- Relevant memories.
- Weekly availability.
- Existing milestones.

For a progress request, retrieve:
- Completed tasks.
- Pending tasks.
- Missed deadlines.
- Milestone status.
- Goal completion data.

Never send the entire database to the AI.

Use relevant, permission-checked, limited context.

Create a context assembly service that produces a structured context object for each AI capability.

### 12. AI Reliability and Security

Implement:
- Structured output validation.
- Request timeouts.
- Retry policies.
- Token limits.
- Model configuration.
- Error handling.
- Rate limiting.
- User-level authorization.
- AI request logging.
- Sensitive data redaction.
- Cost tracking.

AI should return structured recommendations, not execute unrestricted operations.

Every tool invocation must be validated by the backend.

### 13. Final Testing and Verification

Perform tests for each capability.

Roadmap:
- Valid roadmap generation.
- Invalid structured output.
- Unrealistic deadlines.
- Missing user context.
- Duplicate generated tasks.

Prioritization:
- Urgent deadlines.
- Equal priorities.
- Completed tasks.
- Tasks without deadlines.

Scheduling:
- No available time.
- Conflicting events.
- Tasks longer than available slots.
- Different timezones.
- Multiple deadlines.

Memory:
- Correct retrieval.
- User isolation.
- Duplicate memories.
- Deleted memories.
- Irrelevant context.

Research:
- Search provider errors.
- No results.
- Duplicate sources.
- Invalid URLs.
- Unsupported claims.

Perform end-to-end tests using actual test database records and mocked external AI/search responses.

Also conduct a controlled live-provider smoke test using a configured API key.

Evaluate output quality using a documented test dataset and measurable criteria:
- Schema validity.
- Deadline consistency.
- Schedule feasibility.
- Task reference accuracy.
- Source attribution.
- Context relevance.

### 14. Completion Documentation

Create:

- docs/PHASE_2_COMPLETION_REPORT.md
- docs/PHASE_2_TEST_REPORT.md
- docs/AI_ARCHITECTURE.md
- docs/AI_PROMPTS.md
- docs/AI_TOOL_DOCUMENTATION.md
- docs/AI_EVALUATION_REPORT.md

Report:
- Implemented AI features.
- AI provider configuration.
- Context retrieval strategy.
- Memory architecture.
- Tool definitions.
- Test results.
- Evaluation results.
- Known limitations.
- Security findings.
- Estimated AI operating costs.

### 15. Phase 2 Final Goal

Phase 2 is complete when users can communicate with LifeOS naturally and receive context-aware, useful, structured recommendations.

LifeOS must be able to generate realistic roadmaps, prioritize tasks, propose schedules, remember relevant preferences, and research information.

All recommendations must be validated and users must approve consequential changes.

Only after all acceptance criteria pass should Phase 3 begin.