# Phase 2 Implementation Plan (AI Personal Assistant)

## Approach
Build Phase 2 in small vertical slices on top of Phase 1. Reuse Phase 1 domain tables/services for real records. Every mutation-capable AI action uses draft -> validate -> approve -> persist via existing services.

## Slice Order
1. **P2-S0 Docs & boundaries**
   - Deliver: `PHASE_2_REQUIREMENTS.md`, `AI_ARCHITECTURE.md`, this plan; confirm Phase 1 baseline.
   - Check: conflicts resolved in `tasks2.md`.

2. **P2-S1 AI foundation**
   - Deliver: AI module package, provider interface, OpenAI adapter skeleton, config/env, redacted logging, error/timeout handling.
   - Check: app boots; config validated; no secrets logged.

3. **P2-S2 Conversations/chat**
   - Deliver: conversation/message migrations + APIs + chat UI + mocked provider tests.
   - Check: user-isolated history; messages persist; provider errors handled.

4. **P2-S3 Context + read tools**
   - Deliver: context assembler and read-only tool handlers for tasks/goals/calendar/memory.
   - Check: minimal scoped context; ownership enforced.

5. **P2-S4 Roadmap drafts + approval mapping**
   - Deliver: roadmap draft tables/APIs/UI; approval maps to existing goals/milestones/tasks.
   - Check: no core writes before approval; valid mapping/dedupe.

6. **P2-S5 Prioritization**
   - Deliver: deterministic scoring + AI explanation endpoint/UI.
   - Check: real task IDs only; no silent mutation.

7. **P2-S6 Scheduling proposals**
   - Deliver: availability/conflict engine + proposal/approval flow to calendar events.
   - Check: no overlaps/invented slots; approval required.

8. **P2-S7 Memory**
   - Deliver: memory table/APIs/UI; candidate confirmation flow; retrieval integration.
   - Check: user-managed, selective, no sensitive auto-save.

9. **P2-S8 Research**
   - Deliver: search provider interface + research sessions/sources + cited summaries + save/convert flow.
   - Check: source-backed output; graceful failures.

10. **P2-S9 Hardening/eval/docs**
   - Deliver: rate limits, audit metrics, full tests, eval dataset/report, completion docs.
   - Check: `mvn test`, lint/build pass; reports complete.

## Mapping to tasks2.md
- P2-S0: 0.1-0.5
- P2-S1: 1.1-1.6
- P2-S2: 2.1-2.7
- P2-S3: 8.1-8.4 (+ context parts of 2.4)
- P2-S4: 3.1-3.8
- P2-S5: 4.1-4.5
- P2-S6: 5.1-5.6
- P2-S7: 6.1-6.6
- P2-S8: 7.1-7.6
- P2-S9: 9.1-9.5, 10.1-10.6, 11.1-11.7
