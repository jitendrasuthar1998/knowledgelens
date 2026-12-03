# KnowledgeLens — AI Document Intelligence Assistant

A production-minded **PERN + Next.js + AI** Retrieval-Augmented Generation (RAG) platform built from first principles—featuring custom `httpOnly` JWT authentication, PostgreSQL + `pgvector` HNSW semantic search, grounded page-level citations, hallucination abstention, prompt-injection defense, and 60fps token streaming.

---

## Key Features

### Applied AI & RAG Pipeline
- **First-Principles PDF Ingestion:** Validates `%PDF-` magic bytes and 10MB size limits, extracts digital text page-by-page (`unpdf`), detects scanned/image-only PDFs, and runs a custom Recursive Character Chunker (600 chars, 120 overlap) with page provenance.
- **Vector Search (`pgvector`):** Generates 768-dimensional embeddings (`gemini-embedding-001`) with an in-memory LRU/TTL query cache and retrieves Top-5 chunks via `pgvector` HNSW cosine distance (`<=>`).
- **Hallucination & Injection Safeguards:** Enforces a `0.50` cosine similarity threshold with explicit abstention mode on off-topic queries, plus `sanitizeDocumentContent()` and `<document_context>` XML delimiting against indirect prompt injection.
- **Verifiable Citations:** Parses `[Source: <DocName>, Page <N>]` markers into clean clickable source cards and a `SourceInspector` modal.

### Security, Auth & Multi-Tenant Persistence
- **Custom JWT Cookie Auth:** Password hashing via `bcryptjs` (cost factor `12`) and 7-day `HS256` JWTs (`jose`) stored in `httpOnly`, `sameSite: "lax"` cookies (`/login`, `/signup`).
- **Strict Ownership Isolation:** Every document, vector search, chat, and conversation query is scoped by `user_id` to prevent IDOR.
- **Cross-Device Sync:** Multi-document switcher (`GET/POST/DELETE /api/documents`) and document-scoped conversation history (`conversations`, `messages`) persisted in PostgreSQL.

### Frontend Performance & UX
- **60fps Streaming:** Buffers incoming `ReadableStream` tokens in `useRef` and batches UI updates via `requestAnimationFrame` into an isolated `<StreamingBubble>`, keeping memoized `<MessageList>` at 0 re-renders while streaming.
- **Cancellation & Formatting:** `AbortController` mid-stream stop support, ChatGPT/Gemini-inspired light theme, and an XSS-safe custom Markdown renderer (`MarkdownContent`).

---

## Architecture

```
[Browser (React 19 + Tailwind v4)]
   │  Sends `kl_session` httpOnly cookie
   ▼
[Next.js 16 App Router (Route Handlers + Zod 4)]
   ├── /api/auth/*           ──> bcryptjs + jose JWT ──> PostgreSQL (`users`)
   ├── /api/documents/*      ──> unpdf + Chunker + Embeddings ──> pgvector (`documents`, `document_chunks`)
   ├── /api/conversations/*  ──> User- & Document-Scoped Chat History (`conversations`, `messages`)
   └── /api/chat             ──> Cached Query Embedding ──> pgvector (<=>) ──> Gemini Stream ──> Save Messages
```

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, Lucide Icons
- **Backend:** Next.js Route Handlers (Node.js), Zod 4, `bcryptjs`, `jose`, `unpdf`
- **Database:** PostgreSQL + `pgvector` (HNSW cosine index) via `pg`
- **AI Models:** Google Gemini (`gemini-2.5-flash` for streaming chat, `gemini-embedding-001` for 768-dim vectors)

---

## Getting Started

### Prerequisites
- **Node.js 22+** (required by `unpdf` / `pdfjs-dist` for ES2025 `Iterator`)
- **PostgreSQL 15+** with the `pgvector` extension enabled (e.g., Supabase)
- **Google Gemini API Key**

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (or `.env.local`) and fill in your credentials:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001

# For Supabase on IPv4 networks, use the Session Pooler connection string
DATABASE_URL=postgresql://postgres:password@host:5432/postgres

# Generate with: openssl rand -base64 32
AUTH_SECRET=your_32_byte_random_auth_secret_here
```

### 3. Initialize Database & Run Dev Server
Tables and indexes in `src/lib/db/schema.sql` are automatically initialized on first signup or upload, or you can run `src/lib/db/schema.sql` directly in your PostgreSQL console.

```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000), create an account at `/signup`, upload a PDF, and start chatting.

---

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

---

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [How KnowledgeLens Works (End-to-End Flow)](docs/HOW_KNOWLEDGELENS_WORKS.md)
- [PERN + AI Interview Guide](docs/PERN_AI_INTERVIEW_GUIDE.md)
- [Custom Auth Architecture & Tracker](docs/AUTH_IMPLEMENTATION_TRACKER.md)
- [Future Roadmap: Embeddable Store Widget](docs/EMBEDDABLE_WIDGET_ARCHITECTURE.md)
