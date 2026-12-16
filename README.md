# LifeOS

**Your Life. One Operating System.**

LifeOS is a full-stack personal operating system that connects daily tasks, long-term goals, milestones, calendar events, appointments, reminders, and an approval-first AI assistant inside one cohesive workspace.

---

## Overview

LifeOS separates public product storytelling from a fast, focused authenticated workspace:

- **Public Homepage (`/`)**: Cinematic, scroll-driven dark-space introduction built with Three.js GPU particles, GSAP ScrollTrigger, static/reduced-motion fallbacks, and auth-aware entry (`Sign In` / `Get Started` when signed out, `Open Dashboard` when signed in).
- **Task & Recurrence Management (`/tasks`, `/tasks/[id]`)**: Filterable, sortable task lists with priority/status indicators, categories, estimated duration, due-date tracking, reminders, and independent recurring series (`DAILY`, `WEEKLY`, `MONTHLY`).
- **Goals, Milestones & Progress (`/goals`, `/goals/[id]`)**: Structured goals with milestones, linked tasks, and automatic progress rollups.
- **Calendar & Appointments (`/calendar`, `/appointments`)**: Timezone-aware Day, Week, and Month schedule views, dedicated upcoming appointments view, recurrence management, and custom reminder offsets.
- **Notifications & Settings (`/notifications`, `/categories`, `/settings`)**: In-app reminder notifications with unread polling, category color tagging, user timezone configuration, and password management.
- **Review-First AI Assistant & Roadmap Planner (`/assistant`, `/assistant/roadmaps`)**:
  - Context-aware chat backed by the user's real LifeOS tasks, goals, and schedule.
  - Explicit **Proposal** workflow for task mutations (`CREATE_TASK`, `UPDATE_TASK`, `COMPLETE_TASK`, `DELETE_TASK`) requiring user approval before any workspace data changes.
  - **AI Roadmap Planner** that generates structured goal/milestone/task drafts you can edit and approve into real LifeOS records.

---

## Tech Stack

### Frontend
- **Framework**: Next.js `16.5.1` (App Router, Turbopack, Cache Components) & React `19.3.1`
- **Language & Styling**: TypeScript `5`, Tailwind CSS `4.3.3`, Geist & Geist Mono fonts
- **3D & Scroll Motion**: Three.js (custom GLSL particle shaders) & GSAP (`ScrollTrigger`)
- **Forms & Validation**: React Hook Form + Zod
- **Icons**: Lucide React
- **Testing & Linting**: Vitest `5`, React Testing Library, jsdom, ESLint (`eslint-config-next`)

### Backend & AI
- **Runtime & Framework**: Java `21`, Spring Boot `3.4.13`
- **Security**: Spring Security session cookies (`LIFEOS_SESSION`) with CSRF protection (`/api/auth/csrf`)
- **Persistence**: PostgreSQL, Spring Data JPA (`ddl-auto: validate`), Flyway migrations
- **API Docs**: Springdoc OpenAPI (`springdoc-openapi-starter-webmvc-ui`)
- **AI Orchestration**: `@openai/agents` + `openai` SDK targeting Groq's OpenAI-compatible Chat Completions endpoint

---

## Project Structure

```text
life_os_proj/
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Public LifeOS homepage
│   │   ├── globals.css              # Shared LifeOS dark design tokens & utilities
│   │   ├── (auth)/                  # /login and /register
│   │   ├── (app)/                   # Authenticated workspace routes
│   │   │   ├── dashboard/
│   │   │   ├── tasks/
│   │   │   ├── goals/
│   │   │   ├── calendar/
│   │   │   ├── appointments/
│   │   │   ├── notifications/
│   │   │   ├── categories/
│   │   │   ├── settings/
│   │   │   └── assistant/           # Chat + /assistant/roadmaps
│   │   ├── api/ai/                  # Next.js AI roadmap generation route
│   │   └── assistant/               # Next.js AI chat message route
│   ├── components/
│   │   ├── marketing/               # Public homepage nav, 3D particle hero, sections, footer
│   │   ├── ui/                      # Shared UI badges & primitives
│   │   └── ...                      # AppShell, AuthProvider, TaskForm, CalendarView, etc.
│   └── lib/                         # API client, timezone helpers, AI provider adapters
├── backend/                         # Spring Boot 3.4 API, Flyway migrations & JUnit tests
├── docs/                            # Architecture, requirements & API documentation
├── design.md                        # Visual identity, homepage & product UI specification
└── .env.example                     # Environment variable template
```

---

## Getting Started

### Prerequisites

- **Node.js** & **npm** (for the Next.js frontend)
- **Java 21** & **Maven** (a bundled Maven `3.9.9` distribution is included under `backend/.tools/`)
- **PostgreSQL** database (local or hosted, e.g., Neon)

### 1. Environment Configuration

Copy `.env.example` to `.env` (or `backend/.env`) and fill in your database and AI provider credentials:

```bash
cp .env.example .env
```

Key variables in [`.env.example`](.env.example):

- **Database**: `SPRING_DATASOURCE_URL` / `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` (or `DATABASE_URL`)
- **Frontend → Backend proxy**: `BACKEND_URL` (defaults to `http://localhost:8080`, rewritten for `/api/:path*` in [`next.config.ts`](next.config.ts))
- **AI Assistant**: `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_AI_MODEL` / `AI_MODEL`

### 2. Run the Backend

From the `backend/` directory (listening on port `8080` by default):

```bash
cd backend
mvn spring-boot:run
```

On Windows PowerShell, if Maven is not installed globally, you can use the bundled Maven binary:

```powershell
cd backend
.\.tools\apache-maven-3.9.9\bin\mvn.cmd spring-boot:run
```

### 3. Run the Frontend

From the repository root (listening on `http://localhost:3000`):

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the public homepage, or sign in / register to open your LifeOS workspace.

---

## Scripts & Verification

### Frontend

```bash
npm run lint    # Run ESLint
npm test        # Run Vitest unit & component tests
npm run build   # Build production Next.js app
npm run start   # Serve production build
```

### Backend

```bash
cd backend
mvn test        # Run Spring Boot & JUnit test suite
```

---

## Documentation

- [Design Direction & Visual System](design.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [AI Architecture](docs/AI_ARCHITECTURE.md)
- [AI Tool Documentation](docs/AI_TOOL_DOCUMENTATION.md)
- [Phase 1 API Documentation](docs/PHASE_1_API_DOCUMENTATION.md)
