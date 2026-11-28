# KnowledgeLens — Custom Authentication Architecture & Implementation Plan

## 1. Overview & Objectives
To support **cross-device chat history** and **private per-user documents** without relying on browser-local `localStorage` or third-party auth vendors, KnowledgeLens will implement **first-principles custom authentication** backed by PostgreSQL, `bcryptjs`, and `jose` (signed JWTs stored in `httpOnly` cookies).

### Core Goals
- **User Accounts:** Secure Signup, Login, Logout, and Current Session (`/api/auth/me`) flows.
- **Cross-Device Sync:** Persist `conversations`, `messages`, and `documents` in PostgreSQL scoped by `user_id`.
- **Zero-Trust APIs:** Every document, search, chat, and conversation endpoint verifies the caller's session and enforces record ownership (`user_id`).
- **MERN-Transferable Skills:** Uses industry-standard Node/Express/Next.js security primitives (salted password hashing, `httpOnly` cookies, JWT verification, Zod validation, and IDOR prevention).

---

## 2. System Architecture & Flows

### A. High-Level Architecture
```
[Browser Client]
   │  (Automatically sends `kl_session` httpOnly cookie on same-origin requests)
   ▼
[Next.js App Router (Server)]
   ├── /api/auth/signup  ──> Zod Validation ──> bcryptjs.hash() ──> INSERT users ──> Sign JWT ──> Set-Cookie
   ├── /api/auth/login   ──> Zod Validation ──> SELECT users ──> bcryptjs.compare() ──> Sign JWT ──> Set-Cookie
   ├── /api/auth/logout  ──> Clear `kl_session` Cookie
   ├── /api/auth/me      ──> Verify JWT Cookie ──> Return { id, name, email }
   │
   ├── /api/documents/*  ──> requireAuth() ──> Scope queries by user_id
   ├── /api/conversations/* ──> requireAuth() ──> CRUD conversations & messages by user_id
   └── /api/chat         ──> requireAuth() ──> RAG (user's doc) ──> Stream LLM ──> Save messages to DB
```

### B. Signup Flow
1. User submits `{ name, email, password }` on `/signup`.
2. Server validates payload with Zod (valid email, password min 8 chars).
3. Email is normalized (`email.trim().toLowerCase()`).
4. Check if `email` already exists in `users` -> return `409 Conflict` if taken.
5. Hash password with `bcryptjs.hash(password, 12)`.
6. Insert user into `users` table (`id`, `name`, `email`, `password_hash`).
7. Sign JWT (`{ sub: user.id, email: user.email, name: user.name }`) with `AUTH_SECRET` using `jose` (`HS256`, 7-day expiry).
8. Set `kl_session` cookie (`httpOnly: true`, `sameSite: "lax"`, `secure: prod`, `path: "/"`).
9. Redirect user to `/` with active session.

### C. Login Flow
1. User submits `{ email, password }` on `/login`.
2. Server validates payload with Zod and normalizes email.
3. Query `users` by `email`.
4. Compare `password` against `user.password_hash` via `bcryptjs.compare()`.
5. If user not found OR password mismatch -> return generic `401 Unauthorized` (`"Invalid email or password."`) to prevent user enumeration.
6. Sign JWT and set `kl_session` `httpOnly` cookie.
7. Redirect user to `/`.

### D. Authenticated Request & Cross-Device Sync Flow
1. User logs in from **Device B** (e.g., phone or another laptop).
2. Browser receives `kl_session` cookie.
3. App calls `GET /api/documents` and `GET /api/conversations`.
4. Server extracts cookie -> verifies JWT signature & expiry -> gets `userId` (`payload.sub`).
5. PostgreSQL returns only rows where `user_id = $1`.
6. User sees all their uploaded PDFs and full chat history across devices.

---

## 3. Database Schema Design (`PostgreSQL`)

```sql
-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Scope Documents to Users
ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS documents_user_id_idx ON documents(user_id);

-- 3. Conversations Table (Cross-Device Chat History)
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'New Chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS conversations_user_id_idx ON conversations(user_id, updated_at DESC);

-- 4. Messages Table
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS messages_conversation_id_idx ON messages(conversation_id, created_at ASC);
```

---

## 4. API Endpoints Specification

| Method | Endpoint | Auth Required | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/signup` | No | Register new user, hash password, set session cookie |
| `POST` | `/api/auth/login` | No | Verify credentials, set session cookie |
| `POST` | `/api/auth/logout` | No | Clear `kl_session` cookie |
| `GET` | `/api/auth/me` | Optional | Return current user or `null` (`401` if strict) |
| `GET` | `/api/conversations` | Yes | List user's conversations ordered by `updated_at DESC` |
| `POST` | `/api/conversations` | Yes | Create a new conversation |
| `GET` | `/api/conversations/[id]` | Yes | Fetch conversation + ordered messages (owner only) |
| `DELETE` | `/api/conversations/[id]` | Yes | Delete conversation & cascade messages (owner only) |

---

## 5. Security & Cookie Standards

- **Cookie Name:** `kl_session`
- **Cookie Flags:**
  - `httpOnly: true` — blocks JavaScript (`document.cookie`) access, mitigating XSS token theft.
  - `sameSite: "lax"` — protects against CSRF on state-changing requests while allowing normal navigation.
  - `secure: process.env.NODE_ENV === "production"` — enforces HTTPS in production.
  - `path: "/"` & `maxAge: 60 * 60 * 24 * 7` (7 days).
- **Environment Variable:** `AUTH_SECRET` (minimum 32-byte random secret in `.env`).
- **Ownership Enforcement (IDOR Defense):** Every `GET`, `DELETE`, or `RAG search` query includes `AND user_id = $userId` (or joins through `documents.user_id`).

---

## 6. Step-by-Step Implementation Plan

- [ ] **Step 1: Dependencies & Environment Setup**
  - Install `bcryptjs`, `@types/bcryptjs`, and `jose`.
  - Add `AUTH_SECRET` to `.env` and `.env.example`.

- [ ] **Step 2: Database Schema & User/Conversation Helpers**
  - Update `src/lib/db/schema.sql` and `src/lib/db/index.ts` (`initializeDatabase`) with `users`, `conversations`, `messages`, and `documents.user_id`.
  - Create `src/lib/db/users.ts` (`createUser`, `findUserByEmail`, `findUserById`).
  - Create `src/lib/db/conversations.ts` (`listConversations`, `createConversation`, `getConversationWithMessages`, `appendMessage`, `deleteConversation`).

- [ ] **Step 3: Auth Core Utilities & Zod Schemas**
  - Create `src/lib/validation/auth.ts` (`signupSchema`, `loginSchema`).
  - Create `src/lib/auth/password.ts` (`hashPassword`, `verifyPassword`).
  - Create `src/lib/auth/session.ts` (`signSessionToken`, `verifySessionToken`, `setSessionCookie`, `clearSessionCookie`, `getCurrentUser`, `requireAuth`).

- [ ] **Step 4: Auth Route Handlers**
  - `POST /api/auth/signup`
  - `POST /api/auth/login`
  - `POST /api/auth/logout`
  - `GET /api/auth/me`

- [ ] **Step 5: Protect & Scope Existing APIs**
  - Update `GET /api/documents`, `POST /api/documents/upload`, `GET/DELETE /api/documents/[id]`, `POST /api/documents/search`, and `POST /api/chat` to require auth and scope queries by `user_id`.

- [ ] **Step 6: Frontend Auth Pages & Navigation State**
  - Build light-themed `/login` and `/signup` pages (`src/app/login/page.tsx`, `src/app/signup/page.tsx`).
  - Add auth state / user menu + Logout button in top navigation (`src/app/page.tsx`).
  - Redirect or prompt unauthenticated users cleanly.

- [ ] **Step 7: Cross-Device Conversation Sidebar / History**
  - Add conversation endpoints (`/api/conversations`, `/api/conversations/[id]`).
  - Load user conversations on login, save user/assistant messages on completion, and support switching/creating/deleting conversations.

