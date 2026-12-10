# KnowledgeLens Embed — Implementation Progress Tracker

Reference Architecture: [`docs/EMBEDDABLE_WIDGET_ARCHITECTURE.md`](./EMBEDDABLE_WIDGET_ARCHITECTURE.md)

## Status Overview

| Step | Milestone | Status | Key Files |
|---|---|---|---|
| **Step 1** | Database Schema & Bot Helpers | `Done` | `src/lib/db/schema.sql`, `src/lib/db/index.ts`, `src/lib/db/bots.ts` |
| **Step 2** | Owner Bot Management APIs (`GET/POST /api/bots`, `PATCH/DELETE /api/bots/[id]`) | `Done` | `src/lib/validation/bot.ts`, `src/app/api/bots/**` |
| **Step 3** | Public Widget APIs (`GET /api/widget/[botKey]`, `POST /api/widget/chat`) | `Done` | `src/app/api/widget/[botKey]/route.ts`, `src/app/api/widget/chat/route.ts` |
| **Step 4** | Embeddable Chat Page (`/embed/[botKey]`) + CSP `frame-ancestors` | `Done` | `src/app/embed/[botKey]/page.tsx`, `src/components/widget/EmbedChatWidget.tsx`, `next.config.ts` |
| **Step 5** | Universal Vanilla JS Loader (`public/widget.js`) | `Done` | `public/widget.js` |
| **Step 6** | Owner Dashboard "Embed Widget" Settings & Live Preview | `Done` | `src/components/widget/EmbedSettingsModal.tsx`, `src/components/chat/ChatShell.tsx` |
| **Step 7** | Visitor Tracking, Analytics & Unanswered Questions | `Done` | `widget_conversations`, `widget_messages`, `src/lib/db/widget-analytics.ts`, `src/app/api/bots/[id]/analytics/route.ts` |
| **Step 8** | Multi-Layer Exact + Semantic Response Caching & Auto-Invalidation | `Done` | `widget_response_cache`, `src/lib/db/widget-cache.ts`, `src/app/api/widget/chat/route.ts` |

---

## Detailed Checklist

### Step 1: Database Schema & Bot Helpers
- [x] Add `bots` table and indexes (`bots_user_id_idx`, `bots_public_key_idx`) to `src/lib/db/schema.sql`
- [x] Add `bots` creation to `initializeDatabase()` in `src/lib/db/index.ts`
- [x] Create `src/lib/db/bots.ts` (`createBot`, `listBotsByUser`, `getBotById`, `getBotByPublicKey`, `updateBot`, `deleteBot`)

### Step 2: Owner Bot Management APIs
- [x] Create Zod schemas for bot creation & updates (`src/lib/validation/bot.ts`)
- [x] Create `GET /api/bots` and `POST /api/bots` (protected with `requireAuth()`, block demo mode mutations)
- [x] Create `PATCH /api/bots/[id]` and `DELETE /api/bots/[id]` (owner-scoped)

### Step 3: Public Widget APIs (Origin Check + IP Rate Limit + Multi-PDF RAG)
- [x] Create `GET /api/widget/[botKey]` returning only safe public config (`name`, `welcomeMessage`, `primaryColor`, `isActive`)
- [x] Create `POST /api/widget/chat` with Origin/Referer whitelist check, IP rate limit (`checkRateLimit`), owner-scoped `searchSimilarChunks` across all owner PDFs (`documentId = undefined`), and `streamGeminiChat`

### Step 4: Embeddable Chat Page (`/embed/[botKey]`) & CSP Headers
- [x] Build compact light-themed widget UI at `src/app/embed/[botKey]/page.tsx` (`EmbedChatWidget`)
- [x] Re-use `MarkdownContent` and `StreamingBubble` with `localStorage` persistence (`kl_widget_<botKey>`)
- [x] Configure `next.config.ts` headers so `/embed/:path*` allows `frame-ancestors *` while keeping app routes protected

### Step 5: Universal Loader Script (`public/widget.js`)
- [x] Create lightweight vanilla JS loader (`public/widget.js`) reading `data-bot`
- [x] Mount floating launcher button + responsive `<iframe>` drawer

### Step 6: Owner Dashboard "Embed Widget" UI
- [x] Build Embed Widget configuration modal/panel (bot name, welcome message, accent color, allowed origins, active toggle)
- [x] Show copyable `<script>` snippet and live widget preview

### Step 7: Visitor Analytics & Unanswered Questions
- [x] Add `widget_conversations` and `widget_messages` tables
- [x] Log visitor context (`visitor_id`, `page_url`, `country`, `city`, `ip_hash`, `was_answered`, `top_similarity`)
- [x] Build Owner Analytics view highlighting unanswered questions (`GET /api/bots/[id]/analytics` + Analytics tab in `EmbedSettingsModal`)

### Step 8: Multi-Layer Exact + Semantic Caching
- [x] Add `widget_response_cache` table with HNSW index
- [x] Implement 3-tier standalone query lookup (Exact match → `>= 0.92` semantic match → Full RAG)
- [x] Auto-invalidate bot cache on document upload (`POST /api/documents/upload`) or delete (`DELETE /api/documents/[id]`)
