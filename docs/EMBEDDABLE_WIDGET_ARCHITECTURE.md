# KnowledgeLens Embed — Client-Side Store & Website AI Widget

## 1. Vision & Why We Are Building This

### What Is It?
**KnowledgeLens Embed** extends KnowledgeLens from a personal RAG workspace into a **multi-tenant B2B SaaS platform** (similar to Chatbase / Intercom Fin / Crisp AI).

- **Store / Website Owner:** Logs into the KnowledgeLens Dashboard, uploads their business PDFs (return policies, product catalogs, FAQs, user manuals), configures their widget appearance and allowed domains, and copies a **1-line `<script>` tag**.
- **Store / Website Visitor:** Visits any external website (Shopify, WordPress, HTML, Next.js, React) and chats with a floating AI widget in the bottom-right corner. Every answer is **strictly grounded** in the owner's uploaded PDFs.

### Why This Idea Is Strong (Product + Engineering Value)
1. **Real-World SaaS Use Case:** Businesses don't want another internal ChatGPT clone—they want an AI assistant embedded directly on their storefront or docs site that answers customer questions 24/7 without making up fake policies.
2. **Reuses 85–90% of Existing KnowledgeLens:**
   - Custom Auth (`users`) → **Owner Dashboard**
   - PDF Ingestion + `pgvector` HNSW → **Owner Knowledge Base**
   - `0.50` Cosine Abstention + XML Prompt-Injection Defense → **Customer-Facing Safety** (prevents visitors from jailbreaking a store's bot)
   - `60fps` `requestAnimationFrame` Streaming + Markdown Renderer → **Snappy Widget UX**
3. **High-Signal Engineering Challenges:** Demonstrates multi-tenancy, public vs. authenticated API boundaries, `iframe` CSS isolation, Origin/CORS enforcement, IP rate limiting, and CSP `frame-ancestors` configuration.

---

## 2. System Architecture

```
[External Store / Website (e.g., https://mystore.com)]
   │  <script src="https://knowledgelens.app/widget.js" data-bot="kl_pub_xxx"></script>
   │
   ▼
[widget.js (Lightweight Vanilla JS Loader)]
   │  Creates floating launcher button + sandboxed <iframe>
   ▼
[<iframe> -> https://knowledgelens.app/embed/kl_pub_xxx]
   │
   ├── GET  /api/widget/kl_pub_xxx   ──> Returns public theme, bot name, welcome message
   └── POST /api/widget/chat         ──> 1. Origin / Allowed-Domain Check
                                         2. IP Rate Limiter (abuse protection)
                                         3. Lookup bot -> owner user_id
                                         4. Cached Query Embedding + pgvector search (owner's PDFs only)
                                         5. Grounded Gemini Stream (with 0.50 abstention + injection defense)
```

### Why `<iframe>` + `widget.js` instead of injecting React directly into the host page?
- **Zero CSS Collisions:** Host websites (Shopify themes, WordPress, Bootstrap) have aggressive global CSS that would break Tailwind styles—and our Tailwind styles could break the host store. An `<iframe>` isolates DOM and CSS completely.
- **Security Isolation:** Cookies, `localStorage`, and JS execution inside the widget stay isolated from the host site.
- **Universal Compatibility:** Works on plain HTML, Shopify, WordPress, Webflow, React, or Next.js with a single `<script>` tag.

---

## 3. End-to-End Flows

### A. Store / Website Owner Flow (Authenticated)
1. Owner signs up / logs in at `/login`.
2. Uploads business PDFs (e.g., `shipping_policy.pdf`, `product_guide.pdf`) in the Document Drawer.
3. Opens **Embed Widget** settings in the dashboard:
   - Sets **Bot Name** (e.g., `"Acme Store Support"`), **Welcome Message**, and **Accent Color**.
   - Adds **Allowed Origins** (e.g., `https://acmestore.com`, `http://localhost:5500` for testing).
4. Copies the generated snippet:
   ```html
   <script
     src="https://your-domain.com/widget.js"
     data-bot="kl_pub_9f8a7b6c5d4e"
     defer
   ></script>
   ```
5. Pastes it before `</body>` on their website.

### B. Store Visitor Flow (Unauthenticated Public User)
1. Visitor opens `https://acmestore.com`.
2. `widget.js` loads asynchronously, reads `data-bot`, and renders a floating chat button at `bottom-right`.
3. Visitor clicks the button → `widget.js` toggles an `<iframe>` loading `/embed/kl_pub_9f8a7b6c5d4e`.
4. `/embed/[botKey]` fetches `GET /api/widget/[botKey]` to render the bot's name, color, and welcome message.
5. Visitor asks *"What is your return policy?"* → sends `POST /api/widget/chat` with `{ botKey, messages }`.
6. Server verifies `Origin` + rate limit, runs `searchSimilarChunks()` scoped strictly to the bot owner's documents, and streams a grounded Markdown response (or abstains cleanly if the PDF doesn't cover it).
7. Visitor's temporary chat history stays in the widget's `localStorage` keyed by `kl_widget_<botKey>` (appropriate here since store visitors do not log in).

---

## 4. Knowledge Base Model: One Widget, Multiple PDFs

- **Single Widget per Store / Website:** A store owner does **not** create separate widgets for each PDF. They get **one `bots` config (`botKey`)** for their website.
- **Multi-PDF Unified Retrieval:** The owner can upload as many PDFs as they want (`shipping_policy.pdf`, `returns.pdf`, `catalog.pdf`, `faq.pdf`, etc.).
- **How Retrieval Works:** `POST /api/widget/chat` calls `searchSimilarChunks(queryEmbedding, 5, undefined, 0, bot.userId)` — passing `documentId = undefined` so `pgvector` searches across **all** of the owner's uploaded documents simultaneously and cites the exact matching PDF and page.
- *(Optional toggle: add `include_in_widget BOOLEAN DEFAULT TRUE` on `documents` if an owner wants to exclude a draft PDF from the live widget without deleting it.)*

### Database Schema Additions (`PostgreSQL`)

```sql
-- Widget / Bot Configurations owned by authenticated users
CREATE TABLE IF NOT EXISTS bots (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL UNIQUE,          -- e.g. 'kl_pub_...'
  name TEXT NOT NULL DEFAULT 'AI Assistant',
  welcome_message TEXT NOT NULL DEFAULT 'Hi! How can I help you today?',
  primary_color TEXT NOT NULL DEFAULT '#2563eb',
  allowed_origins TEXT[] NOT NULL DEFAULT '{}', -- Whitelisted domains
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS bots_user_id_idx ON bots(user_id);
CREATE INDEX IF NOT EXISTS bots_public_key_idx ON bots(public_key);
```

*(Optional Phase 2 enhancement: add `bot_documents (bot_id, document_id)` if an owner wants multiple bots with different PDFs, or `widget_logs` for owner analytics.)*

---

## 5. API Endpoints Specification

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/bots` | Owner (`requireAuth`) | List owner's embeddable bots |
| `POST` | `/api/bots` | Owner (`requireAuth`) | Create a bot with generated `kl_pub_...` key |
| `PATCH` | `/api/bots/[id]` | Owner (`requireAuth`) | Update bot name, colors, `allowed_origins`, `is_active` |
| `DELETE` | `/api/bots/[id]` | Owner (`requireAuth`) | Delete bot (owner only) |
| `GET` | `/api/widget/[botKey]` | Public | Return safe public config (`name`, `welcomeMessage`, `primaryColor`) |
| `POST` | `/api/widget/chat` | Public (Origin + Rate Limit) | Stream grounded RAG response using owner's documents |

---

## 6. Security & Production Requirements (Critical for Public Widgets)

1. **Origin / Domain Whitelisting:**
   - `POST /api/widget/chat` inspects the request's `Origin` (or `Referer`) header.
   - If `allowed_origins` is configured and the caller's origin is not in the list → reject with `403 Forbidden`. Prevents competitors or scrapers from embedding your `botKey` on another site and draining your Gemini quota.
2. **IP Rate Limiting:**
   - Apply a sliding-window / fixed-window rate limiter (e.g., 20 messages/minute per IP) on `POST /api/widget/chat` returning `429 Too Many Requests` when exceeded.
3. **Zero Internal Data Leakage:**
   - `GET /api/widget/[botKey]` and `POST /api/widget/chat` must **never** return `user_id`, internal SQL errors, or raw document chunks to unauthenticated visitors.
4. **CSP `frame-ancestors` Headers:**
   - Keep `/`, `/login`, `/signup` protected against clickjacking (`frame-ancestors 'self'`).
   - Allow `/embed/:path*` to be framed by external store domains (`frame-ancestors *` or dynamically matched origins).
5. **Prompt-Injection & Abstention:**
   - Reuse `buildRagSystemInstruction()` (with `<document_context>` XML delimiting) and `buildAbstentionInstruction()` (`RAG_SIMILARITY_THRESHOLD = 0.50`) so visitors cannot trick the bot into ignoring instructions or inventing store discounts/policies.

---

## 7. Step-by-Step Implementation Plan

- [ ] **Step 1: Database Schema & Bot Helpers**
  - Add `bots` table to `src/lib/db/schema.sql` and `initializeDatabase()` in `src/lib/db/index.ts`.
  - Create `src/lib/db/bots.ts` (`createBot`, `listBotsByUser`, `getBotByPublicKey`, `updateBot`, `deleteBot`).
- [ ] **Step 2: Owner Bot Management APIs**
  - Create `GET/POST /api/bots` and `PATCH/DELETE /api/bots/[id]` with Zod validation and `requireAuth()`.
- [ ] **Step 3: Public Widget APIs + Rate Limiter**
  - Create `src/lib/rate-limit.ts` (in-memory IP rate limiter for widget chat).
  - Create `GET /api/widget/[botKey]` and `POST /api/widget/chat` (Origin check + rate limit + owner-scoped `searchSimilarChunks` + `streamGeminiChat`).
- [ ] **Step 4: Embeddable Chat Page (`/embed/[botKey]`)**
  - Build a compact, light-themed chat UI (`src/app/embed/[botKey]/page.tsx`) reusing `MarkdownContent` and `StreamingBubble`.
  - Configure `next.config.ts` headers so `/embed/*` is iframe-embeddable.
- [ ] **Step 5: Universal Loader Script (`public/widget.js`)**
  - Vanilla JS script (~3KB, zero dependencies) that mounts the floating launcher button, opens/closes the `/embed/[botKey]` iframe, and supports mobile full-width drawer sizing.
- [ ] **Step 6: Owner Dashboard "Embed Widget" Modal / Page**
  - Allow owners to create/edit their bot, set `allowed_origins`, test the live widget preview, and copy the `<script>` embed snippet.

---

## 8. Visitor Tracking, Analytics & Unanswered Questions (No Visitor Login Required)

### Do Store Visitors Need to Log In?
**No.** Requiring login on a public storefront kills engagement. Instead, the widget collects **automatic context** + **optional lightweight lead capture**:

| Data Point | How It's Collected | Why the Store Owner Needs It |
|---|---|---|
| **Anonymous `visitor_id`** | Random UUID stored in widget `localStorage` | Groups a shopper's messages into one conversation thread |
| **`page_url` & `referrer`** | Passed by `widget.js` (`window.location.href`) | Shows *which product/checkout page* the visitor was on when asking |
| **Country / City (`country`, `city`)** | Platform geo headers (`x-vercel-ip-country`, `cf-ipcountry`) | Geographic insights without intrusive browser location prompts |
| **Hashed IP (`ip_hash`) + `user_agent`** | `SHA-256(ip + salt)` on server | Enables rate limiting & unique-visitor counts while staying privacy/GDPR-friendly |
| **`was_answered` & `top_similarity`** | From RAG threshold (`confidentChunks.length > 0`) | Identifies **Unanswered Questions** where the owner's PDF lacked info |
| **Optional Lead (`visitor_name`, `visitor_email`)** | Pre-chat form or fallback when AI abstains | Captures customer contact so human support can follow up |

### Analytics Schema (`widget_conversations` & `widget_messages`)
```sql
CREATE TABLE IF NOT EXISTS widget_conversations (
  id UUID PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  visitor_name TEXT,
  visitor_email TEXT,
  page_url TEXT,
  country TEXT,
  city TEXT,
  ip_hash TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS widget_messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES widget_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  was_answered BOOLEAN NOT NULL DEFAULT TRUE, -- FALSE when RAG abstained (< 0.50 similarity)
  top_similarity REAL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS widget_conversations_bot_idx
ON widget_conversations(bot_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS widget_messages_unanswered_idx
ON widget_messages(conversation_id) WHERE was_answered = FALSE;
```

### Owner Dashboard Analytics View (Step 7)
- **Total Chats & Resolution Rate:** `%` of visitor questions answered with high confidence (`was_answered = TRUE`).
- **Unanswered Questions Queue:** Filters `was_answered = FALSE` so the store owner sees exact gaps in their PDFs (e.g., *"Do you ship to Dubai?"*) and can update their documentation.
- **Page & Geo Context:** Shows which URL and country/city each question came from, plus any captured visitor email.

---

## 9. Multi-Layer Response & Semantic Caching (Cost & Latency Optimization)

In public store/website widgets, 70–80% of visitors ask the same top FAQs (*"What is your return policy?"*, *"How long does shipping take?"*). Instead of calling the LLM on every request, `POST /api/widget/chat` uses a **3-tier lookup pipeline** for standalone questions (`messages.length === 1`):

```
Visitor Question (Standalone)
   │
   ├── Tier 1: Exact-Match Cache (normalized_question)
   │     └─ Hit ──> Return cached answer (~10ms, 0 embedding + 0 LLM cost)
   │
   ├── Tier 2: Semantic Cache (pgvector question_embedding <=> >= 0.92)
   │     └─ Hit ──> Return cached answer (~30ms, 0 LLM cost)
   │
   └── Tier 3: Full RAG Pipeline (searchSimilarChunks + Gemini stream)
         └─ On completion ──> Save (normalized_question, embedding, answer) to cache
```

### Cache Table Schema (`widget_response_cache`)
```sql
CREATE TABLE IF NOT EXISTS widget_response_cache (
  id UUID PRIMARY KEY,
  bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  normalized_question TEXT NOT NULL,
  question_embedding vector(768) NOT NULL,
  answer TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bot_id, normalized_question)
);

CREATE INDEX IF NOT EXISTS widget_cache_embedding_hnsw_idx
ON widget_response_cache
USING hnsw (question_embedding vector_cosine_ops);
```

### Cache Safety & Invalidation Rules
1. **Standalone-Only Guard:** Only check/write the cache when `messages.length === 1`. Multi-turn follow-ups (e.g. *"Explain point 2"*) depend on prior chat context and bypass the cache.
2. **High Semantic Threshold (`>= 0.92`):** Prevents false cache hits on subtly different questions (*"Do you ship to India?"* vs *"Do you ship to USA?"*).
3. **Automatic Invalidation on PDF Change:** Whenever the store owner uploads a new PDF or deletes an existing PDF (`POST /api/documents/upload`, `DELETE /api/documents/[id]`), delete cached rows for that owner's bot (`DELETE FROM widget_response_cache WHERE bot_id = ...`) so visitors never receive stale answers.

