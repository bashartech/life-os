# Phase 1 Detail Explanation (Beginner-Friendly, Java Spring Boot Focus)

This document explains what we built for **Phase 1 (Slice 0 + Slice 1 Auth Core)**, how the backend works from start to end, and how the Next.js frontend talks to the Spring Boot backend for authentication.

It is written for a first-time Spring Boot user.

---

## 1. What Was Built (Current State)

### Completed
- **Slice 0 (planning docs)**
  - `docs/PROJECT_CONTEXT.md`
  - `docs/PHASE_1_REQUIREMENTS.md`
  - `docs/ARCHITECTURE.md`
  - `docs/IMPLEMENTATION_PLAN.md`
- **Slice 1 (Scaffold + Auth + DB, auth core only)**
  - Spring Boot backend created in `backend/`
  - PostgreSQL/Neon DB config + Flyway migration for `users`
  - Auth APIs: register, login, logout, csrf, current user (`/me`)
  - Session-based auth with HttpOnly cookie + CSRF protection
  - Next.js pages for register/login + protected dashboard/settings shell
  - Next.js rewrite/proxy to backend (`/api/*`)

### Not fully finished yet (important)
- Frontend automated tests not set up yet
- Backend tests pass on H2 test DB (not a separate Neon test branch)
- Full Phase 1 features (tasks/goals/calendar/reminders etc.) are not implemented yet

---

## 2. Big Picture (How the Whole System Works)

## Pieces
1. **Frontend (Next.js)** in `src/`
   - Shows pages (login/register/dashboard/settings)
   - Sends API requests to `/api/...`
2. **Backend (Spring Boot)** in `backend/`
   - Receives API requests
   - Validates input
   - Checks passwords / sessions
   - Reads/writes database
   - Returns JSON responses
3. **Database (Neon PostgreSQL)**
   - Stores users (and later tasks/goals/etc.)

## Why Next.js rewrite is used
In `next.config.ts` we proxy:
- Browser calls `http://localhost:3000/api/...`
- Next.js forwards to `http://localhost:8080/api/...`

This makes frontend and backend feel like **same origin** in development, which makes session cookies + CSRF much easier.

---

## 3. What "Java Spring Boot Backend" Means (Simple)

- **Java** = programming language
- **Spring Boot** = framework that helps you build backend APIs quickly
- **Maven** = build tool (downloads libraries, compiles code, runs app/tests)

In Spring Boot, we usually organize code by responsibility:
- **Controller** = receives HTTP requests (API endpoints)
- **Service** = business logic (rules)
- **Repository** = database access
- **Entity** = database table model (Java class mapped to table)
- **DTO** = request/response shapes for API
- **Config** = security/settings

---

## 4. What We Installed / Used (Backend)

## Installed/available tools on your machine (used in this session)
- Java JDK 21 (Eclipse Adoptium)
- Node.js + npm (already used for frontend)
- Maven was downloaded temporarily to run backend commands (because `mvn` was not on PATH)

## Main backend libraries (from `backend/pom.xml`)
- `spring-boot-starter-web`
  - Builds REST APIs (controllers, JSON, Tomcat server)
- `spring-boot-starter-security`
  - Authentication, sessions, CSRF protection, password security support
- `spring-boot-starter-data-jpa`
  - Database ORM layer (JPA/Hibernate)
- `spring-boot-starter-validation`
  - Request validation annotations like `@NotBlank`, `@Email`
- `flyway-core` + `flyway-database-postgresql`
  - Database migrations (create/update tables in controlled way)
- `postgresql` driver
  - Connects Java app to PostgreSQL/Neon
- `spring-boot-starter-test`, `spring-security-test`
  - Testing support
- `h2` (test scope)
  - In-memory DB for tests (fast, local)

## Frontend libraries added for auth UI
- `react-hook-form` (form handling)
- `zod` (validation schema)
- `@hookform/resolvers` (connect zod to RHF)

---

## 5. Backend Folder Structure (What Each File Does)

## Root/backend config
- `backend/pom.xml`
  - Maven project file
  - Declares dependencies, Java version, Spring Boot version
- `backend/src/main/resources/application.yml`
  - Main backend configuration (DB, Flyway, session cookie, port)
- `backend/src/main/resources/db/migration/V1__create_users.sql`
  - Flyway migration: creates `users` table

## Java source (`backend/src/main/java/com/lifeos/backend`)
- `LifeOsBackendApplication.java`
  - App entry point (`main` method starts Spring Boot)
- `EnvLoader.java`
  - Loads `.env` file values into system properties (simple helper)
  - Also normalizes Neon `DATABASE_URL` to JDBC format and extracts username/password if needed

### `auth` package (login/register/logout logic)
- `auth/AuthController.java`
  - API endpoints for auth (`/api/auth/...`)
- `auth/AuthService.java`
  - Business logic for register/login/current user
- `auth/DbUserDetailsService.java`
  - Tells Spring Security how to load a user from DB by email
- `auth/dto/RegisterRequest.java`
  - Shape + validation rules for register request JSON
- `auth/dto/LoginRequest.java`
  - Shape + validation rules for login request JSON

### `users` package (user data)
- `users/User.java`
  - JPA entity mapped to `users` table
- `users/UserRepository.java`
  - Database query interface for users
- `users/UserController.java`
  - `/api/users/me` endpoint
- `users/dto/UserResponse.java`
  - Safe user data returned to frontend (no password hash)

### `common` package (shared code)
- `common/config/SecurityConfig.java`
  - Spring Security configuration (session, CSRF, protected routes, password encoder)
- `common/error/ApiError.java`
  - Standard JSON error response format
- `common/error/ApiException.java`
  - Custom exception with status code + error code
- `common/error/GlobalExceptionHandler.java`
  - Converts validation/auth/app errors into clean JSON responses

## Tests
- `backend/src/test/java/com/lifeos/backend/LifeOsBackendApplicationTests.java`
  - Checks Spring context starts
- `backend/src/test/java/com/lifeos/backend/auth/AuthControllerTest.java`
  - Tests register/login/me/logout and duplicate email / unauthorized access
- `backend/src/test/resources/application.yml`
  - Test config (uses H2 in-memory DB)

---

## 6. Backend Startup Flow (What Happens When You Run `mvn spring-boot:run`)

## Command (Windows PowerShell)
```powershell
$env:JAVA_HOME='C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot'
$env:Path="$env:JAVA_HOME\bin;C:\Users\HP12D5~1\AppData\Local\Temp\opencode\maven\apache-maven-3.9.9\bin;$env:Path"
cd D:\DATA\life_os\life_os_proj\backend
mvn spring-boot:run
```

## Step-by-step startup
1. **Maven reads `pom.xml`**
   - Understands project name, dependencies, plugins
2. **Maven compiles Java code**
   - Source in `src/main/java` -> compiled classes in `target/`
3. **Spring Boot starts**
   - `LifeOsBackendApplication.main(...)` runs
4. **`EnvLoader.loadIfPresent()` runs**
   - Reads `.env` (root) if present
   - Loads env values into system properties (only if not already set)
   - Normalizes Neon URL (fixes `postgres://...` / extracts user/pass if embedded)
5. **Spring loads `application.yml`**
   - Reads DB URL/username/password from env/system properties
   - Sets server port (`8080`), session cookie settings, Flyway/JPA settings
6. **Flyway runs migrations**
   - Checks `db/migration` folder
   - Applies `V1__create_users.sql` if not already applied
7. **Spring Security config loads**
   - `SecurityConfig` creates security rules, password encoder, auth manager
8. **Tomcat web server starts**
   - Backend listens on `http://localhost:8080`
9. **Controllers become available**
   - `/api/auth/...` and `/api/users/me`

If DB URL is wrong, startup fails during datasource/Flyway initialization (which you saw earlier).

---

## 7. Database / Migration Flow (Flyway)

## Why Flyway?
It versions database changes. Instead of manually creating tables in Neon every time, we keep SQL migration files in code.

## Current migration
- `backend/src/main/resources/db/migration/V1__create_users.sql`

Creates:
- `users` table
- columns: `id`, `name`, `email`, `password_hash`, `timezone`, `created_at`, `updated_at`
- unique email constraint
- email index

## How it runs
- On backend startup, Flyway checks schema history table in DB
- If `V1` not applied, it executes the SQL
- If already applied, it skips

This makes DB setup repeatable.

---

## 8. Authentication Design (What We Chose)

## Auth style
- **Server session authentication** (not JWT)
- Session stored server-side (Spring Security session)
- Browser receives session cookie (`LIFEOS_SESSION`, HttpOnly)

## CSRF protection
- Enabled because browser cookies are used
- Backend sends CSRF token via `/api/auth/csrf`
- Frontend sends token in `X-XSRF-TOKEN` header for mutating requests (POST/PUT/PATCH/DELETE)

## Why this is good for beginners
- Easier mental model than JWT refresh tokens
- Browser + same-origin rewrite works naturally with cookies

---

## 9. Frontend -> Backend Auth Flow (Step by Step)

## Important frontend files
- `src/lib/api.ts` (API helper + CSRF handling)
- `src/components/auth-context.tsx` (auth context type/hooks)
- `src/components/auth-provider.tsx` (session check + route guarding + logout)
- `src/app/(auth)/register/page.tsx` (register form)
- `src/app/(auth)/login/page.tsx` (login form)
- `src/app/(app)/layout.tsx` (protected app layout)
- `src/components/app-shell.tsx` (sidebar/header/logout button)
- `src/app/(app)/dashboard/page.tsx` (placeholder after login)
- `src/app/(app)/settings/page.tsx` (shows `/api/users/me` data)

## A) User opens Register page (`/register`)
1. Next.js renders `src/app/(auth)/register/page.tsx`
2. User fills form (name, email, password, timezone)
3. Zod + React Hook Form validate inputs in browser
4. On submit, page calls `apiFetch("/api/auth/register", { method: "POST", body: ... })`

## B) `apiFetch` (frontend) does extra work
File: `src/lib/api.ts`
1. Detects method is POST (mutating)
2. Calls `getCsrfToken()`
3. `getCsrfToken()` fetches `GET /api/auth/csrf` (with cookies)
4. Adds `X-XSRF-TOKEN` header
5. Sends POST to `/api/auth/register` with JSON body and `credentials: "include"`

## C) Next.js rewrite forwards request
File: `next.config.ts`
- `/api/auth/register` (frontend origin) -> `http://localhost:8080/api/auth/register`

## D) Spring Security filter chain checks request
File: `backend/src/main/java/com/lifeos/backend/common/config/SecurityConfig.java`
1. Request enters Spring Security filter chain
2. CSRF filter checks token for POST request
3. Authorization rules check endpoint access
   - `/api/auth/register` is `permitAll()` so no login required

## E) Controller receives request
File: `backend/src/main/java/com/lifeos/backend/auth/AuthController.java`
- `@PostMapping("/register")` maps the URL
- `@Valid @RequestBody RegisterRequest request`:
  - Parses JSON into `RegisterRequest`
  - Runs Bean Validation annotations

## F) Service performs business logic
File: `backend/src/main/java/com/lifeos/backend/auth/AuthService.java` (`register`)
1. Normalizes email (lowercase/trim)
2. Checks duplicate email via repository
3. Validates timezone
4. Hashes password with BCrypt (`PasswordEncoder`)
5. Creates `User` entity
6. Saves to DB via `UserRepository`
7. Returns safe `UserResponse` DTO (no password hash)

## G) Repository saves to DB
Files:
- `backend/src/main/java/com/lifeos/backend/users/UserRepository.java`
- `backend/src/main/java/com/lifeos/backend/users/User.java`

Spring Data JPA generates SQL behind the scenes (Hibernate ORM) to insert into `users` table.

## H) Response goes back to frontend
- Backend returns `201 Created` + user JSON
- Frontend shows success and redirects to `/login`

---

## 10. Login Flow (Most Important Auth Flow)

## A) User submits login form
File: `src/app/(auth)/login/page.tsx`
1. User enters email/password
2. Zod validates locally
3. Frontend calls `POST /api/auth/login` via `apiFetch`

## B) Backend login endpoint
File: `AuthController.java`
- `login()` receives `LoginRequest`
- Passes request + servlet request/response to `AuthService.login(...)`

## C) AuthService.login() authenticates credentials
File: `AuthService.java`
1. Builds `UsernamePasswordAuthenticationToken(email, password)`
2. Calls `authenticationManager.authenticate(...)`
3. Spring Security asks `DbUserDetailsService.loadUserByUsername(email)`
4. `DbUserDetailsService` loads user from DB using `UserRepository.findByEmailIgnoreCase(...)`
5. Returns Spring Security `UserDetails` with:
   - email (username)
   - password hash
   - role `ROLE_USER`
6. Spring compares raw password with stored BCrypt hash
7. If invalid -> auth exception -> 401 response
8. If valid -> creates security context and saves it in session
9. Returns current user info (`UserResponse`)

## D) Session cookie is created
Because session auth is enabled:
- Spring stores authenticated user in server session
- Response sets cookie (e.g. `LIFEOS_SESSION`, HttpOnly)
- Browser keeps cookie and sends it on next requests (same origin via Next rewrite)

## E) Frontend refreshes auth state
After login success (`login/page.tsx`):
- calls `refresh()` from auth provider
- `refresh()` calls `GET /api/users/me`
- if success, user is stored in React context
- user is redirected to `/dashboard`

---

## 11. `/api/users/me` (Session Check) Flow

This endpoint is used to know "who is logged in?"

## Frontend
- `AuthProvider` calls `GET /api/users/me` on load (`refresh()`)
- Also after login

## Backend
- `SecurityConfig` requires authentication for `/api/**` except register/login/csrf
- `UserController.me()` gets `Authentication` from Spring Security
- `AuthService.me()` finds user by authenticated email and returns `UserResponse`

## Result
- If session valid -> 200 + user JSON
- If not logged in -> 401

This powers:
- protected routes
- showing current user in header/settings
- redirecting logged-in users away from login/register

---

## 12. Logout Flow

## Frontend
- `AppShell` logout button -> `AuthProvider.logout()`
- Sends `POST /api/auth/logout` via `apiFetch` (CSRF header included)
- Clears local CSRF cache and user state
- Redirects to `/login`

## Backend
- `AuthController.logout()` uses `SecurityContextLogoutHandler`
- Invalidates session / clears auth context
- Returns `{ "message": "Logged out" }`

After logout, `/api/users/me` should return 401.

---

## 13. CSRF in This Project (Simple Explanation)

## Problem
When using cookies for auth, browsers automatically send cookies. That can be abused by CSRF attacks.

## Our solution
- Backend enables CSRF (`SecurityConfig`)
- Backend provides token at `GET /api/auth/csrf`
- Frontend stores token in memory (`api.ts`) and sends `X-XSRF-TOKEN` on mutations
- Backend validates token for unsafe methods (POST/PUT/PATCH/DELETE)

## Example
`POST /api/auth/login` will fail without valid CSRF token.

---

## 14. Validation and Error Handling

## Frontend validation (early)
- Zod schemas in login/register pages
- Prevents bad form submission before API call

## Backend validation (source of truth)
- DTO annotations (`@NotBlank`, `@Email`, `@Size`)
- `@Valid` in controller triggers validation

## Error response format
`ApiError` + `GlobalExceptionHandler` return consistent JSON like:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": ["email: must be a well-formed email address"],
    "timestamp": "..."
  }
}
```

This makes frontend error display easier.

---

## 15. How Password Security Works

- We never store plain password.
- On register:
  - password is hashed with BCrypt (`PasswordEncoder` bean)
  - hash stored in `users.password_hash`
- On login:
  - Spring Security compares entered password with stored BCrypt hash
- API responses return `UserResponse` (no password hash)

---

## 16. Files That Work Together (Auth Map)

## Register
- `src/app/(auth)/register/page.tsx`
- `src/lib/api.ts`
- `next.config.ts` (rewrite)
- `backend/.../auth/AuthController.java`
- `backend/.../auth/dto/RegisterRequest.java`
- `backend/.../auth/AuthService.java`
- `backend/.../users/UserRepository.java`
- `backend/.../users/User.java`
- `backend/.../common/error/GlobalExceptionHandler.java`

## Login
- `src/app/(auth)/login/page.tsx`
- `src/lib/api.ts`
- `AuthController.java`
- `auth/dto/LoginRequest.java`
- `AuthService.java`
- `DbUserDetailsService.java`
- `SecurityConfig.java`
- `UserRepository.java`

## Session check / protected UI
- `src/components/auth-provider.tsx`
- `src/components/app-shell.tsx`
- `src/app/(app)/layout.tsx`
- `src/app/(app)/settings/page.tsx`
- `UserController.java`
- `AuthService.java`

## Logout
- `src/components/auth-provider.tsx`
- `AuthController.java`
- `SecurityConfig.java` (session/security context behavior)

---

## 17. How to Run Backend + Frontend (Local)

## Terminal 1 (Backend)
```powershell
$env:JAVA_HOME='C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot'
$env:Path="$env:JAVA_HOME\bin;C:\Users\HP12D5~1\AppData\Local\Temp\opencode\maven\apache-maven-3.9.9\bin;$env:Path"
cd D:\DATA\life_os\life_os_proj\backend
mvn spring-boot:run
```

Backend URL: `http://localhost:8080`

## Terminal 2 (Frontend)
```powershell
cd D:\DATA\life_os\life_os_proj
npm run dev
```

Frontend URL: `http://localhost:3000`

---

## 18. Common Beginner Confusions (Important)

## "Do I open pom.xml to run backend?"
No. `pom.xml` is configuration. You run Maven commands in the `backend` folder.

## "Why `mvn` not recognized?"
Maven is not installed globally in PATH. Use full Maven path (or install Maven and add to PATH).

## "Why did Neon URL fail before?"
Your `.env` had a URL with embedded credentials (`postgresql://user:pass@host/db`).  
JDBC driver expects a clean JDBC URL and separate username/password properties.  
We fixed this in `EnvLoader.java`.

## "Where is the password checked?"
Not in controller. Controller receives request -> service asks Spring Security auth manager -> Spring Security uses `DbUserDetailsService` + `PasswordEncoder`.

## "Where is SQL written?"
For this slice, mostly no manual SQL in Java code.  
- Table creation SQL is in Flyway migration file
- User queries are handled by Spring Data JPA repository methods

---

## 19. What To Learn Next (Recommended Order)

1. Read `AuthController.java` and follow each endpoint
2. Read `AuthService.java` to understand business logic
3. Read `SecurityConfig.java` slowly (security rules)
4. Read `api.ts` and `auth-provider.tsx` to see frontend session handling
5. Run backend + frontend and test register/login/logout manually
6. Then implement Slice 2 (profile update/password change)

---

## 20. Quick Mental Model (One Line)

**Next.js form -> `/api` rewrite -> Spring Controller -> Service -> Repository -> Postgres -> JSON response back -> React updates UI/session state.** 

This is the core pattern we will keep using for tasks, goals, calendar, and notifications in later slices.
