# KnowledgeLens — Auth & Cross-Device Persistence Tracker

This document tracks the end-to-end implementation of **Custom Authentication** (`users` + `bcryptjs` + `jose` HTTP-only JWT cookies) and **Cross-Device Chat Persistence** (`conversations` + `messages`).

---

## Overall Progress

| Step | Phase | Status |
|---|---|---|
| **Step 1** | Dependencies (`bcryptjs`, `jose`) & `AUTH_SECRET` env setup | **DONE** |
| **Step 2** | Database schema (`users`, `conversations`, `messages`, `documents.user_id`) & DB helpers | **DONE** |
| **Step 3** | Auth core utilities (Zod schemas, password hashing, JWT session cookies) | **DONE** |
| **Step 4** | Auth API routes (`/api/auth/signup`, `/login`, `/logout`, `/me`) | **DONE** |
| **Step 5** | Protect & scope existing APIs (`/api/documents/*`, `/api/chat`) by `user_id` | **DONE** |
| **Step 6** | Frontend `/login` & `/signup` pages + Navbar auth state | **DONE** |
| **Step 7** | Cross-device conversation history APIs & UI sidebar | **DONE** |

---

## Detailed Breakdown

### Step 1: Dependencies & Environment Setup
- [x] Install runtime packages: `bcryptjs` (`^3.0.3`), `jose` (`^6.2.18`)
- [x] TypeScript types verified (`bcryptjs` v3 includes built-in `.d.ts`; `jose` is TS-native)
- [x] Configure `AUTH_SECRET` in `.env` and `.env.example`

### Step 2: Database Schema & Query Helpers
- [x] Update `src/lib/db/schema.sql` with `users`, `conversations`, `messages`, and `documents.user_id`
- [x] Update `initializeDatabase()` in `src/lib/db/index.ts`
- [x] Create `src/lib/db/users.ts` (`createUser`, `findUserByEmail`, `findUserById`)
- [x] Create `src/lib/db/conversations.ts` (`listConversations`, `createConversation`, `getConversationWithMessages`, `appendMessage`, `deleteConversation`)

### Step 3: Auth Core Utilities & Validation
- [x] Create `src/lib/validation/auth.ts` (`signupSchema`, `loginSchema`)
- [x] Create `src/lib/auth/password.ts` (`hashPassword`, `verifyPassword` with cost 12)
- [x] Create `src/lib/auth/session.ts` (`signSessionToken`, `verifySessionToken`, `setSessionCookie`, `clearSessionCookie`, `getCurrentUser`, `requireAuth`)

### Step 4: Auth API Route Handlers
- [x] `POST /api/auth/signup` — validate, check duplicate email, hash password, insert user, set `kl_session` cookie
- [x] `POST /api/auth/login` — validate, verify password, generic `401` on failure, set `kl_session` cookie
- [x] `POST /api/auth/logout` — clear `kl_session` cookie
- [x] `GET /api/auth/me` — return current authenticated user or `null`

### Step 5: Protect & Scope Existing Endpoints
- [x] `GET /api/documents` — return only `user_id = currentUser.id`
- [x] `POST /api/documents/upload` — attach `user_id` on insert
- [x] `GET / DELETE /api/documents/[id]` — enforce `AND user_id = currentUser.id` (IDOR defense)
- [x] `POST /api/documents/search` & `POST /api/chat` — enforce `user_id` ownership on vector retrieval

### Step 6: Frontend Auth UI & Session State
- [x] Build `/login` page (`src/app/login/page.tsx`) in light theme
- [x] Build `/signup` page (`src/app/signup/page.tsx`) in light theme
- [x] Add user badge + Sign In / Logout controls in top navigation (`src/app/page.tsx`)

### Step 7: Cross-Device Conversation Persistence
- [x] Build `GET / POST /api/conversations` and `GET / DELETE /api/conversations/[id]`
- [x] Persist user & assistant messages on completion in `POST /api/chat`
- [x] Add conversation switcher / New Chat / Clear Chat wired to PostgreSQL

