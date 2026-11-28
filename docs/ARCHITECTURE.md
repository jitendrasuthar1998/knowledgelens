# KnowledgeLens — System Architecture

## 1. High-Level Overview

KnowledgeLens bridges the gap between private documents (PDFs) and Large Language Models using grounded Retrieval-Augmented Generation (RAG), custom JWT cookie authentication, and cross-device PostgreSQL persistence.

```
[User Browser (Light Theme + Markdown + 60fps rAF Streaming)]
   │  (Sends `kl_session` httpOnly JWT cookie)
   ▼
[Next.js 16 App Router (React 19)]
   ├── /api/auth/*              ──> bcryptjs + jose HS256 JWT ──> PostgreSQL (`users`)
   ├── /api/documents/*         ──> PDF Parser (unpdf) ──> Chunker ──> Embedding API ──> pgvector
   ├── /api/conversations/*     ──> User- & Document-Scoped Chat History (`conversations`, `messages`)
   └── /api/chat (Streaming)    ──> Cached Query Embedding ──> Vector Search (<=>) ──> Grounded LLM Stream ──> Save Messages
```

## 2. Core Architectural Components

1. **Frontend Layer (`src/`):**
   - Next.js 16 App Router (Turbopack) + React 19 + Tailwind CSS v4
   - ChatGPT/Gemini-inspired light theme with XSS-safe `MarkdownContent` renderer
   - Isolated 60fps `requestAnimationFrame` streaming (`StreamingBubble`) + memoized `MessageList`
   - Document-scoped `ConversationSidebar`, `DocumentDrawer`, `ChunkInspector`, and `SourceInspector`

2. **Backend / Orchestration Layer (`src/app/api/`):**
   - Next.js Server Route Handlers with Zod 4 runtime validation
   - Custom authentication (`src/lib/auth/session.ts`, `password.ts`) with `httpOnly`, `sameSite: "lax"` JWT cookies
   - Strict `user_id` ownership enforcement across all document, vector search, chat, and conversation endpoints

3. **Storage & Vector Retrieval Layer (`PostgreSQL + pgvector`):**
   - Relational tables: `users`, `documents`, `document_chunks`, `conversations`, `messages`
   - Vector index: `pgvector` HNSW index on `embedding vector(768)` using cosine distance (`<=>`)
   - Confidence thresholding (`RAG_SIMILARITY_THRESHOLD = 0.50`) + XML context delimiting (`<document_context>`)

4. **Model Provider (`Google Gemini`):**
   - Embedding Model: `gemini-embedding-001` (768-dim Matryoshka vectors, with in-memory LRU/TTL query cache)
   - Chat Completion Model: `gemini-2.5-flash` (streaming via `generateContentStream`)

## 3. Security & Boundary Principles
- AI provider API keys (`GEMINI_API_KEY`) and `AUTH_SECRET` reside strictly on the server (`process.env`).
- Passwords hashed with `bcryptjs` (cost factor 12); sessions stored in `httpOnly` cookies rather than `localStorage`.
- Uploaded PDFs are validated via `%PDF-` magic bytes, 10MB cap, and sanitized against indirect prompt injection.
