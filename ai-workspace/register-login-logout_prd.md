Date created: 2026-08-26
Date last modified: 2026-08-26

# Register / Login / Logout - Technical PRD

## Overview/Problem

QuizMaker is a greenfield application whose longer-term goal is to let multiple teachers collaborate on a shared test bank of multiple-choice questions. Before any MCQ or collaboration features can exist, the product needs a durable concept of a teacher identity. Today there is no user store and no way to register, sign in, or sign out. This phase introduces basic user management and intentionally simple authentication so later sprints can attach quiz features to real users.

---

## Hypothesis

We believe that delivering registration, login, and logout with a hashed-password user store will establish a minimal multi-teacher identity foundation for QuizMaker without blocking the next sprint on MCQ work.

---

## Scope

### In Scope

What will be built in this feature:

- Create a `users` database table with primary key, first name, last name, username, email address, and password (stored hashed)
- Allow username and email to hold the same value (no requirement that they differ)
- Hash passwords before persisting them; never store plain-text passwords
- Hash the password on the client before it is sent in HTTP POST bodies for register and login, so the wire payload is not plain text and can be compared against the stored hash
- Create a User Service that provides core user-management operations: create, update, and delete users, plus the reads needed for login
- Expose HTTP endpoints for Register, Login, and Logout
- Wire registration and login flows through the User Service for all database reads and writes
- Keep authentication intentionally simple for phase 1
- After successful registration or login, redirect the user to a basic/stub MCQ page (no MCQ create/manage behavior)
- Implement every phase using a test-driven development (TDD) workflow with **Vitest** as the unit-testing framework (Red → Green; phase done only when tests pass and phase acceptance criteria are met)

### Out of Scope

What is explicitly not being built now but may be considered later:

- Social login
- OAuth or other token-based authentication
- JWT tokens
- Session management
- Cookies
- Any other session-management mechanism
- MCQ creation, editing, listing, or management (stub page only)
- Shared test-bank collaboration features
- Password reset / forgot-password flows
- Email verification
- Role-based access control beyond “teacher user exists”
- Admin tooling for user management beyond the User Service API surface needed by register/login/logout

### Cut

Things that were considered during planning but deliberately removed (and why):

- Full MCQ functionality in phase 1 - Deferred to the next sprint; only a stub page is required after auth success
- JWT / session / cookie-based auth - Explicitly out of scope; phase 1 keeps auth intentionally simple
- Requiring username and email to be distinct values - Cut; same value is allowed for both fields

---

## Technical Requirements

### Database Schema

A single `users` table backs registration and login. Passwords are stored only as hashes. Username and email may be identical for a given user; uniqueness constraints still apply per column so two different users cannot share the same username or the same email.

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
```

**Column notes:**

| Column | Purpose |
|--------|---------|
| `id` | Primary key |
| `first_name` | User first name |
| `last_name` | User last name |
| `username` | Login identifier; may equal `email` |
| `email` | Contact / alternate identifier; may equal `username` |
| `password_hash` | Hashed password only — never plain text |
| `created_at` / `updated_at` | Audit timestamps |

### API Endpoints

Registration and login must use the User Service for all database interaction. Logout is exposed for API completeness; with sessions/cookies/JWT out of scope, it does not invalidate server-side session state.

#### POST /api/auth/register

**Request Body:**
```json
{
  "firstName": "Ada",
  "lastName": "Lovelace",
  "username": "ada@example.com",
  "email": "ada@example.com",
  "passwordHash": "<client-hashed-password>"
}
```

**Notes:**
- `username` and `email` may be the same value
- `passwordHash` is the password already hashed on the client before the POST; plain-text passwords must not be sent
- Server persists the hash via the User Service (create user); it must not store a plain-text password

**Response:**
- Success (201): Created user summary (no password/hash returned), e.g. `{ "id", "firstName", "lastName", "username", "email" }`
- Error (400): Validation error (missing fields, invalid email format, empty names, etc.)
- Error (409): Username or email already exists
- Error (500): Server error

#### POST /api/auth/login

**Request Body:**
```json
{
  "usernameOrEmail": "ada@example.com",
  "passwordHash": "<client-hashed-password>"
}
```

**Notes:**
- Client hashes the provided password before the POST
- User Service looks up the user by username or email and compares the submitted hash to `password_hash`
- On success, the client is directed to the stub MCQ page (same as after registration)

**Response:**
- Success (200): Authenticated user summary (no password/hash returned)
- Error (400): Validation error
- Error (401): Invalid credentials
- Error (500): Server error

#### POST /api/auth/logout

**Request Body:**
```json
{}
```

**Notes:**
- No server-side session, cookie, or token store exists in this phase
- Endpoint acknowledges logout; client clears any local UI state and redirects to login/register

**Response:**
- Success (200): `{ "ok": true }`
- Error (500): Server error

### User Service Responsibilities

The User Service is the single application/service layer for user-management against the database. Auth route handlers call it rather than querying the DB directly.

**Required operations:**

| Operation | Used by | Behavior |
|-----------|---------|----------|
| Create user | Register | Insert row with hashed password; enforce unique username/email |
| Read user by username or email | Login | Fetch user for credential comparison |
| Update user | Future / service completeness | Update mutable profile fields; password updates must store hashes only |
| Delete user | Future / service completeness | Remove user by id |

Register and login flows **must** go through this service for reading and writing user information.

### Security Considerations

- **Never store plain-text passwords.** Persist only `password_hash`.
- **Client-side hashing before POST.** Registration and login hash the password in the browser (or equivalent client) before the HTTP body is sent, so the wire payload is not plain text and can be compared to the stored hash.
- **Do not return password hashes** in API success responses.
- **HTTPS in production** remains assumed transport security; client hashing is an additional requirement of this phase, not a substitute for TLS.
- **No JWT, OAuth, cookies, or session store** in this phase — keep auth intentionally simple.
- **Unique constraints** on `username` and `email` prevent account collisions across teachers.

### User Interface Requirements

#### Register Page (/register)
- Form fields: first name, last name, username, email, password (and optional confirm password for UX)
- Validation: required fields; sensible email format; password non-empty before hashing
- On submit: hash password client-side → POST `/api/auth/register` → on success navigate to stub MCQ page
- Show clear errors for validation failures and 409 conflicts (duplicate username/email)
- Link to login page for existing users

#### Login Page (/login)
- Form fields: username or email, password
- On submit: hash password client-side → POST `/api/auth/login` → on success navigate to stub MCQ page
- Show clear error for invalid credentials (401) without revealing whether username/email exists
- Link to register page for new users

#### Logout
- Control available from authenticated UI (e.g. stub MCQ page header)
- Calls POST `/api/auth/logout`, clears any client-held user display state, redirects to `/login`

#### Stub MCQ Page (/mcq)
- Basic placeholder page reached after successful registration or login
- No MCQ creation, editing, listing, or management UI
- May show a short “coming soon” / placeholder message and a logout action
- Actual MCQ functionality is deferred to the next sprint

---

## Implementation Phases

### TDD Workflow (applies to every phase)

All implementation work in this PRD follows test-driven development with **Vitest**:

1. **Define tests first** from the phase requirements and acceptance criteria below.
2. **Red** — Run Vitest; the new tests are expected to fail (missing modules, failing assertions, or unimplemented behavior).
3. **Implement** only the functionality needed to satisfy those tests.
4. **Green** — Re-run Vitest and progressively make the suite pass.
5. **Done** — A phase is complete only when its Vitest suite is green **and** its phase acceptance criteria are satisfied.

Do not implement phase functionality before its Vitest tests exist and have been observed failing.

---

### Phase 1: Database and User Service - COMPLETED

**Objective**: Persist users and centralize create/read/update/delete behind a User Service.

**Tasks**:
1. Propose/add Vitest (and any agreed test DB harness) per project dependency rules, then write Phase 1 Vitest tests (see below) and confirm they fail (Red)
2. Add database binding/schema support for the `users` table (and indexes)
3. Implement User Service: create, read-by-username-or-email, update, delete
4. Ensure password fields are handled only as hashes at the persistence boundary
5. Re-run Vitest until Phase 1 tests pass (Green) and validate phase acceptance criteria

**Deliverables**:
- `users` table migration / schema
- User Service module under `src/lib/`
- Vitest unit tests for User Service / persistence behavior (written before implementation)
- Unit-level verification of unique username/email constraints

#### Unit-testing strategy (Vitest)

- Prefer pure unit tests around the User Service with an isolated/in-memory or test-database dependency injected into the service
- Assert schema/persistence contracts through the service API (create/read/update/delete), not through UI or HTTP
- Cover happy paths, uniqueness conflicts, username===email allowed case, and “no plain-text password stored”

#### Tests to write before implementation (Red)

Write these Vitest specs first (suggested file: `src/lib/user-service.test.ts`):

1. `createUser` persists a user with id, first name, last name, username, email, and password hash
2. `createUser` allows username and email to be the same value on one user
3. `createUser` stores only the provided hash in `password_hash` (stored value is not a plain-text password)
4. `createUser` rejects duplicate username (conflict / unique violation)
5. `createUser` rejects duplicate email (conflict / unique violation)
6. `findByUsernameOrEmail` returns the user when matched by username
7. `findByUsernameOrEmail` returns the user when matched by email
8. `updateUser` updates mutable fields and, if password is updated, stores a hash only
9. `deleteUser` removes the user so subsequent reads return not found

#### Expected initial state (Red)

- Vitest runs the Phase 1 suite and fails (e.g. modules missing, `users` table absent, or User Service methods unimplemented)

#### Functionality that makes the tests pass

- `users` schema/migration applied in the test environment
- User Service create / read-by-username-or-email / update / delete implemented against the database
- Persistence boundary accepts and stores hashes only

#### Phase acceptance criteria (validate alongside tests)

- [x] `users` table exists with primary key, first name, last name, username, email, and password hash columns
- [x] Username and email may be set to the same value for a single user
- [x] Plain-text passwords are never written to the database
- [x] User Service supports create, update, and delete user operations
- [x] Duplicate username or email on create surfaces a conflict/unique failure usable by later API layers

#### Expected final state (Green)

- All Phase 1 Vitest tests pass
- Phase acceptance criteria above are checked off
- Ready to begin Phase 2 tests (not Phase 2 implementation yet)

---

### Phase 2: Auth API Endpoints - COMPLETED

**Objective**: Expose register, login, and logout HTTP endpoints that use the User Service.

**Tasks**:
1. Write Phase 2 Vitest tests for register/login/logout handlers (see below) and confirm they fail (Red)
2. Implement `POST /api/auth/register`
3. Implement `POST /api/auth/login` with hash comparison via User Service
4. Implement `POST /api/auth/logout` (acknowledge + client-driven clear)
5. Return consistent error codes (400 / 401 / 409 / 500) and never leak password hashes
6. Re-run Vitest until Phase 2 tests pass (Green) and validate phase acceptance criteria

**Deliverables**:
- Route handlers under `src/app/api/auth/`
- Vitest tests for auth route behavior (written before implementation)
- Documented request/response shapes matching this PRD

#### Unit-testing strategy (Vitest)

- Unit-test route handlers (or thin handler wrappers) with the User Service mocked or faked so HTTP status/body contracts are verified in isolation
- Assert that register/login invoke the User Service (not direct DB access)
- Assert responses never include `password` or `passwordHash` / `password_hash`
- Cover validation (400), conflict (409), unauthorized (401), and success (201/200) paths

#### Tests to write before implementation (Red)

Write these Vitest specs first (suggested files under `src/app/api/auth/**/*.test.ts` or colocated `*.test.ts`):

1. `POST /api/auth/register` with valid body calls User Service `createUser` and returns 201 with user summary (no hash)
2. `POST /api/auth/register` allows username === email
3. `POST /api/auth/register` returns 400 when required fields are missing/invalid
4. `POST /api/auth/register` returns 409 when username or email already exists
5. `POST /api/auth/login` with valid credentials looks up via User Service, compares hash, returns 200 user summary (no hash)
6. `POST /api/auth/login` returns 401 for unknown user or mismatched hash
7. `POST /api/auth/login` returns 400 for missing/invalid body fields
8. `POST /api/auth/logout` returns 200 `{ "ok": true }`
9. Register and login handlers do not query the database except through the User Service (spy/mock assertions)

#### Expected initial state (Red)

- Vitest Phase 2 suite fails (routes missing, wrong status codes, or User Service not wired)

#### Functionality that makes the tests pass

- `POST /api/auth/register`, `/login`, and `/logout` route handlers
- Validation and error mapping to 400 / 401 / 409 / 500
- Credential comparison using User Service reads + submitted `passwordHash`
- Response serialization that strips password material

#### Phase acceptance criteria (validate alongside tests)

- [x] Register endpoint creates users only through the User Service
- [x] Login endpoint reads and verifies users only through the User Service
- [x] Logout endpoint is available and returns success for the simple phase-1 flow
- [x] Duplicate username or email on register returns a conflict error
- [x] Invalid login credentials return 401 without exposing password hashes
- [x] No social login, OAuth, JWT, cookies, or session-management mechanism is introduced

#### Expected final state (Green)

- All Phase 2 Vitest tests pass
- Phase acceptance criteria above are checked off
- Ready to begin Phase 3 tests (not Phase 3 implementation yet)

---

### Phase 3: UI Flows and Stub MCQ Page - COMPLETED

**Objective**: Teachers can register, log in, log out, and land on the stub MCQ page.

**Tasks**:
1. Write Phase 3 Vitest tests for client hashing helpers and UI/auth flow units (see below) and confirm they fail (Red)
2. Build `/register` and `/login` pages with client-side password hashing before POST
3. Build stub `/mcq` page with placeholder content and logout
4. Wire success redirects: register/login → `/mcq`; logout → `/login`
5. Surface validation and credential errors in the UI
6. Re-run Vitest until Phase 3 tests pass (Green) and validate phase acceptance criteria

**Deliverables**:
- Register, login, logout UX
- Stub MCQ page (no MCQ features)
- Vitest tests for hashing + UI/auth flow units (written before implementation)
- End-to-end happy-path verification of the three auth flows (manual or scripted), in addition to green Vitest

#### Unit-testing strategy (Vitest)

- Unit-test the password hashing helper so register and login share one contract (deterministic hash for a given input)
- Unit-test submit/navigation helpers (or components with light DOM testing if already available) to assert: hash-then-POST, success → `/mcq`, logout → `/login`, and error surfacing
- Mock `fetch` for register/login/logout calls; assert request bodies contain `passwordHash` and never plain-text `password`
- Keep tests focused on phase behavior; do not assert MCQ domain features on the stub page

#### Tests to write before implementation (Red)

Write these Vitest specs first (suggested files: `src/lib/password.test.ts`, plus UI/helper tests colocated with pages or under `src/`):

1. `hashPassword` returns a non-empty hash different from the plain-text input
2. `hashPassword` is deterministic for the same input (register/login comparison contract)
3. Register submit builds a POST body with `passwordHash` and without plain-text password
4. Login submit builds a POST body with `passwordHash` and without plain-text password
5. Successful register navigation target is `/mcq`
6. Successful login navigation target is `/mcq`
7. Logout calls `POST /api/auth/logout`, clears client-held user display state, and navigates to `/login`
8. Register/login surfaces API validation (400), conflict (409), and unauthorized (401) errors to the user
9. Stub MCQ page renders placeholder content only (no MCQ create/manage controls)

#### Expected initial state (Red)

- Vitest Phase 3 suite fails (hashing helper missing, pages/helpers unimplemented, or wrong navigation/payload behavior)

#### Functionality that makes the tests pass

- Shared client hashing helper used by register and login
- `/register`, `/login`, and `/mcq` pages (stub only) with wired submit/logout behavior
- Client-side hash-before-POST and success/error handling as specified in UI requirements

#### Phase acceptance criteria (validate alongside tests)

- [x] Register and login clients hash the password before the HTTP POST body is sent
- [x] Successful registration redirects (or navigates) to the stub MCQ page
- [x] Successful login redirects (or navigates) to the stub MCQ page
- [x] Stub MCQ page does not implement MCQ create/manage functionality
- [x] Logout returns the user to the login entry UI and clears local auth UI state

#### Expected final state (Green)

- All Phase 3 Vitest tests pass
- Phase acceptance criteria above are checked off
- Overall feature acceptance criteria in the global Acceptance Criteria section can be marked complete once all three phases are green

---

## Technical Implementation Details

### Key Files

- `ai-workspace/register-login-logout_prd.md` - This technical PRD (source of truth for phase 1)
- `src/lib/user-service.ts` - User Service: create, update, delete, and read for auth (D1 + in-memory repositories)
- `src/lib/user-service.test.ts` - Vitest tests for User Service (Phase 1; written first)
- `migrations/0001_create_users.sql` - D1 `users` table schema and indexes
- `vitest.config.mts` - Vitest runner configuration
- `src/lib/auth/register.ts` / `login.ts` / `logout.ts` - Auth handlers (User Service injected; unit-tested)
- `src/lib/auth/register.test.ts` / `login.test.ts` / `logout.test.ts` - Phase 2 Vitest tests (written first)
- `src/lib/auth/schemas.ts` - Zod request schemas for register/login
- `src/app/api/auth/register/route.ts` - Register endpoint
- `src/app/api/auth/login/route.ts` - Login endpoint
- `src/app/api/auth/logout/route.ts` - Logout endpoint
- `src/lib/password.ts` - Shared SHA-256 hashing helper (client register/login contract)
- `src/lib/password.test.ts` - Vitest tests for hashing contract (Phase 3; written first)
- `src/lib/auth/client-auth.ts` - Client submit/logout helpers + local user display state
- `src/lib/auth/client-auth.test.ts` - Phase 3 Vitest tests for UI auth flows (written first)
- `src/app/register/page.tsx` - Registration UI
- `src/app/login/page.tsx` - Login UI
- `src/app/mcq/page.tsx` - Stub MCQ page

### Implementation Patterns

```typescript
// Client: hash before POST — never send plain-text password
const passwordHash = await hashPassword(plainPassword);
await fetch("/api/auth/register", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ firstName, lastName, username, email, passwordHash }),
});

// Server: User Service owns persistence
await userService.createUser({
  firstName,
  lastName,
  username,
  email,
  passwordHash,
});
```

### Important Notes

- Stack baseline: Next.js App Router on Cloudflare Workers; introduce a database only after proposing and adding the chosen dependency (per project working agreements)
- Username and email uniqueness are independent; equality between the two fields on one user is allowed
- Because sessions/cookies/JWT are out of scope, “logged in” after success is a client navigation/state concern in this phase; logout does not revoke a server session
- Client-side hashing algorithm and encoding must be identical for register and login so stored and submitted hashes compare correctly
- Do not implement MCQ domain logic on `/mcq` in this phase
- Every phase uses TDD with Vitest: write failing tests first (Red), implement, then make tests pass (Green); phase completion requires green tests plus phase acceptance criteria

### Assumptions

- Teachers are the primary users registering and logging in
- A single database table is sufficient for phase-1 identity
- Transport will use HTTPS in deployed environments
- “Password hashed before being sent over the wire” means the HTTP JSON body contains a hash, not the plain password
- Logout remains a first-class endpoint even without server-side session invalidation
- Stub MCQ page is enough to prove post-auth navigation for this sprint

---

## Acceptance Criteria

- [x] `users` table exists with primary key, first name, last name, username, email, and password hash columns
- [x] Username and email may be set to the same value for a single user
- [x] Plain-text passwords are never written to the database
- [x] Register and login clients hash the password before the HTTP POST body is sent
- [x] User Service supports create, update, and delete user operations
- [x] Register endpoint creates users only through the User Service
- [x] Login endpoint reads and verifies users only through the User Service
- [x] Logout endpoint is available and returns success for the simple phase-1 flow
- [x] Successful registration redirects (or navigates) to the stub MCQ page
- [x] Successful login redirects (or navigates) to the stub MCQ page
- [x] Stub MCQ page does not implement MCQ create/manage functionality
- [x] Duplicate username or email on register returns a conflict error
- [x] Invalid login credentials return 401 without exposing password hashes
- [x] No social login, OAuth, JWT, cookies, or session-management mechanism is introduced
- [x] Each implementation phase followed TDD with Vitest (tests written first, Red observed, then Green) and phase exit required green tests plus phase acceptance criteria

---

## Success Metrics

| Metric | Target | How Measured |
|--------|--------|--------------|
| Register → stub MCQ happy path | Works end-to-end in local/preview | Manual or scripted flow: submit register → land on `/mcq` |
| Login → stub MCQ happy path | Works end-to-end in local/preview | Manual or scripted flow: submit login → land on `/mcq` |
| Logout returns user to entry UI | Works end-to-end | Logout from stub page → `/login` (or register) with cleared local auth UI state |
| No plain-text password at rest | 100% of stored credentials are hashes | Inspect DB rows after register; `password_hash` is not the typed password |
| Scope discipline | Zero out-of-scope auth mechanisms shipped | Code review against Out of Scope list |
| Phase TDD completion | Each phase’s Vitest suite green before moving on | `vitest` (or `npm test`) run at phase exit; Red observed before implementation |

---

## Dependencies

### External Dependencies
- Database (to be selected/proposed before implementation; Cloudflare D1 is the natural fit for this Workers stack) - Persist `users`
- Client-capable hashing (Web Crypto or agreed library — propose before adding a dependency) - Hash passwords before POST and define the stored-hash contract
- **Vitest** (propose before adding) - Preferred unit-testing framework for TDD across all implementation phases

### Internal Dependencies
- User Service - Create/update/delete/read users for auth flows
- Auth API routes - Register, login, logout HTTP surface
- Register / Login / Stub MCQ pages - Phase-1 UI
- Phase Vitest suites - Red→Green gates for each implementation phase

### Environment / Configuration
- Database binding / connection config as required by the chosen store (local values in `.dev.vars` only; never commit secrets)
- No OAuth client IDs, JWT secrets, or session cookie secrets in this phase

---

## Risks and Mitigation

### Technical Risks
- **Risk**: Client and server disagree on hash algorithm/encoding, so login always fails after register
- **Mitigation**: Document one hashing contract in `src/lib/password.ts` (or equivalent) and reuse the same steps for register and login comparison

- **Risk**: Without sessions/JWT, later MCQ APIs cannot authorize the caller
- **Mitigation**: Accept as known phase-1 limitation; plan a deliberate auth upgrade in a later sprint when MCQ APIs need protection

- **Risk**: Client-side hashing alone is weaker than salted server-side password hashing (e.g. if the wire hash is replayed)
- **Mitigation**: Keep phase 1 simple per requirements; use HTTPS in production; revisit stronger server-side hashing/salting when session/token auth is introduced

- **Risk**: Adding a database dependency without alignment to project rules
- **Mitigation**: Propose the dependency and binding approach before installing; follow AGENTS.md working agreements

- **Risk**: Implementing features before tests exist, undermining TDD
- **Mitigation**: Each phase’s first task is writing Vitest tests and observing Red before production code; phase exit requires Green + acceptance criteria

### User Experience Risks
- **Risk**: Users expect to stay logged in across refresh, but no session exists
- **Mitigation**: Keep UI copy honest for phase 1; stub page can note that full session auth comes later if needed

- **Risk**: Duplicate username/email errors are confusing if username equals email
- **Mitigation**: Return clear 409 messages naming which field conflicted when distinguishable

---

## Troubleshooting Guide

### Register succeeds but login fails with same password
**Problem**: User created, but login returns 401 for the same credentials.
**Cause**: Register and login used different hash inputs, encodings, or algorithms.
**Solution**: Align both flows on the shared hashing helper; re-register or update `password_hash` after fixing the contract.
**Code Reference**: `src/lib/password.ts` (planned)

### Unique constraint error on register when fields look different
**Problem**: 409 or DB unique violation unexpectedly.
**Cause**: Username or email already taken by another user (uniqueness is per column, not “pair”).
**Solution**: Choose a different username or email; confirm existing rows via User Service read paths / DB inspection.

### Logout appears to do nothing on refresh
**Problem**: After logout, refreshing still shows “as if” logged in, or vice versa.
**Cause**: No server session; UI state was not cleared, or stub page does not gate on client state.
**Solution**: Ensure logout clears client-held user display state and navigates to `/login`; do not assume cookie/session clearing.

---

## Notes for AI Agents

**Instructions for AI**: When working with this PRD:
1. Start by reading the Problem and Hypothesis to understand intent
2. Use Scope (In/Out/Cut) to determine boundaries — do not build out-of-scope items (especially JWT, OAuth, cookies, sessions, or real MCQ features)
3. Follow TDD with Vitest for every phase: write the listed tests first, confirm Red, implement, then reach Green
4. Do not mark a phase complete until its Vitest suite passes and its phase acceptance criteria are checked off
5. Update phase status markers as work progresses
6. Add implementation details under "Technical Implementation Details" as code is written
7. Mark acceptance criteria as complete when features work (and tests are green)
8. Add troubleshooting entries when bugs are found and fixed
9. Keep all sections current - remove outdated information
10. Use code references format: `filepath:line-number` when citing code
11. Ask before adding database, hashing, Vitest, or other dependencies
12. Register and login must call the User Service for all user DB access

---

## Current Status

**Last Updated**: 2026-08-26
**Current Phase**: Phase 3 - UI Flows and Stub MCQ Page
**Status**: COMPLETED — awaiting review
**Next Steps**: After review/approval, commit and push Phase 3 to `feature/register-login-logout`
