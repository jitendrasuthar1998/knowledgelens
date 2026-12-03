# KnowledgeLens — Complete End-to-End Project Flow Guide

Yeh guide aapko **zero se end tak** samjhata hai ki KnowledgeLens ke andar har click, API call, database query, aur AI streaming step-by-step kaise kaam karta hai.

---

## 1. Big Picture: Poora System Kaise Connected Hai

KnowledgeLens 3 main layers mein kaam karta hai:

```
┌─────────────────────────────────────────────────────────────────────┐
│ 1. BROWSER (React 19 + Tailwind v4)                                 │
│    src/app/page.tsx, /login, /signup                                │
│    src/components/chat/* & src/components/documents/*               │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ fetch() + `kl_session` httpOnly cookie
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 2. SERVER (Next.js 16 App Router Route Handlers)                    │
│    src/app/api/auth/*          (Signup, Login, Logout, Me)          │
│    src/app/api/documents/*     (Upload, List, Get/Delete, Search)   │
│    src/app/api/conversations/* (List, Create, Get, Delete)          │
│    src/app/api/chat            (RAG Retrieval + Streaming + Save)   │
└───────────────┬───────────────────────────────────┬─────────────────┘
                │                                   │
                ▼                                   ▼
┌───────────────────────────────┐   ┌─────────────────────────────────┐
│ 3A. POSTGRESQL + PGVECTOR     │   │ 3B. GOOGLE GEMINI API           │
│     users, documents,         │   │     gemini-embedding-001 (768d) │
│     document_chunks (vector), │   │     gemini-2.5-flash (stream)   │
│     conversations, messages   │   │                                 │
└───────────────────────────────┘   └─────────────────────────────────┘
```

### Folder Map (Kaunsi File Kya Karti Hai)
- **`src/app/page.tsx`** — Main app shell: session check, top navbar, document switcher, left chat sidebar, and `DocumentDrawer`.
- **`src/components/chat/`** — `ChatContainer` (stream & state brain), `MessageList` (memoized history), `MessageBubble` (Markdown + Source cards), `StreamingBubble` (60fps live stream), `ConversationSidebar`, `SourceInspector`.
- **`src/components/documents/`** — `DocumentDrawer`, `DocumentUploader`, `ChunkInspector`.
- **`src/lib/auth/`** — `password.ts` (`bcryptjs`), `session.ts` (`jose` JWT + `kl_session` cookie helpers).
- **`src/lib/pdf/`** — `validation.ts` (10MB + `%PDF-` magic bytes), `extractor.ts` (`unpdf` page-by-page extraction).
- **`src/lib/ai/`** — `chunking.ts` (recursive splitter), `embeddings.ts` (768d vectors + LRU cache), `rag.ts` (prompts, injection defense, citation parser), `gemini.ts` (streaming wrapper).
- **`src/lib/db/`** — `index.ts` (PG pool + schema init), `users.ts`, `documents.ts`, `conversations.ts`.

---

## 2. Flow 1: Account Signup, Login & Page Load

### Jab user naya account banata hai (`/signup`)
1. User `/signup` ([src/app/signup/page.tsx](file:///home/digi/my-projects/knowledgelens/src/app/signup/page.tsx)) par `name`, `email`, `password` submit karta hai.
2. Browser `POST /api/auth/signup` call karta hai ([src/app/api/auth/signup/route.ts](file:///home/digi/my-projects/knowledgelens/src/app/api/auth/signup/route.ts)).
3. Server par:
   - `signupSchema.safeParse()` (`src/lib/validation/auth.ts`) email normalize (`trim().toLowerCase()`) aur password length (`8–72` chars) check karta hai.
   - `initializeDatabase()` ensure karta hai ki `users`, `documents`, `conversations`, `messages` tables exist karti hain.
   - `findUserByEmail()` check karta hai ki email pehle se registered to nahi (`409 Conflict` if yes).
   - `hashPassword()` (`src/lib/auth/password.ts`) `bcryptjs` (cost factor `12`) se salted hash banata hai.
   - `createUser()` (`src/lib/db/users.ts`) `users` table mein row insert karta hai.
   - `signSessionToken()` (`src/lib/auth/session.ts`) `AUTH_SECRET` se 7-day `HS256` JWT sign karta hai, aur `setSessionCookie()` use `kl_session` **httpOnly** cookie mein set karta hai.
4. UI user ko `/` par redirect kar deta hai.

### Jab user `/` open ya refresh karta hai ([src/app/page.tsx](file:///home/digi/my-projects/knowledgelens/src/app/page.tsx))
1. `useEffect` mount par `GET /api/auth/me` call karta hai.
2. Server `getCurrentUser()` cookie se `kl_session` padh kar JWT verify karta hai aur `{ id, name, email }` return karta hai (ya `null` agar logged in nahi hai).
3. Agar user logged in hai, to `page.tsx` parallel mein 2 APIs call karta hai:
   - `GET /api/documents` → user ke saare uploaded PDFs (`WHERE user_id = $1`).
   - `GET /api/conversations` → user ki saari saved chats (`WHERE user_id = $1`).

---

## 3. Flow 2: PDF Upload, Chunking & Vector Embeddings

Jab user **Upload PDF** par click karke file drop karta hai (`DocumentUploader.tsx`):

```
PDF File -> POST /api/documents/upload
  ├── 1. requireAuth()              -> Verify `kl_session` cookie (401 if missing)
  ├── 2. validateFileBasics()       -> Check .pdf extension & <= 10MB size (413/400)
  ├── 3. validatePdfMagicBytes()    -> Check binary header == `%PDF-` (422)
  ├── 4. extractPdfText()           -> unpdf extracts text page-by-page; rejects scanned PDFs (< 20 chars)
  ├── 5. chunkDocumentPages()       -> Splits each page into ~600-char chunks with 120-char overlap
  ├── 6. generateBatchEmbeddings()  -> Calls `gemini-embedding-001` (batches of 5) -> 768-dim vectors
  └── 7. saveDocumentWithVectors()  -> Inserts into `documents` (with user_id) & `document_chunks`
```

1. Response mein `{ document, chunks }` wapas aata hai.
2. `page.tsx` ka `handleDocumentLoaded()` `activeDocument` set karta hai, `documents` list mein naya PDF add karta hai, aur `handleNewChat()` se us document ke liye fresh chat kholta hai.
3. `DocumentDrawer` ke andar `ChunkInspector` saare generated chunks page-wise aur search filter ke saath dikhata hai.

---

## 4. Flow 3: Document Switch Karna aur Document-Scoped Chats

1. Top navbar dropdown ya `DocumentDrawer` mein jab user kisi saved PDF par click karta hai → `handleSelectDocument(documentId)` chalta hai:
   - `loadDocumentById(documentId)` → `GET /api/documents/[id]` call karke document metadata aur uske `document_chunks` PostgreSQL se laata hai (taaki `SourceInspector` aur `ChunkInspector` kaam karein).
   - Phir `conversations.find(c => c.documentId === documentId)` check karta hai:
     - **Agar us PDF par pehle chat hui hai:** Automatically `loadConversationById()` call karke `GET /api/conversations/[id]` se purane messages load kar deta hai!
     - **Agar pehle koi chat nahi hui:** Fresh chat (`New Chat`) start karta hai.
2. Left sidebar (`ConversationSidebar.tsx`) hamesha sirf active document ki chats (`Chats · <doc name>`) dikhata hai (ya `General Chats` jab koi document selected na ho).
3. Document delete karne par (`DELETE /api/documents/[id]`): PostgreSQL `DELETE FROM documents WHERE id = $1 AND user_id = $2` chalata hai, aur `ON DELETE CASCADE` ki wajah se uske saare `document_chunks` bhi automatically delete ho jaate hain.

---

## 5. Flow 4: Question Puchna — Complete RAG + 60fps Streaming + DB Save

Yeh app ka sabse important flow hai. Jab user question type karke **Send** dabata hai:

### Phase A: Client Preparation (`ChatContainer.tsx`)
1. User ka message optimistically `messages` state mein add hota hai (turant screen par dikhta hai).
2. Agar yeh nayi chat ka pehla message hai (`conversationId === null` aur user logged in hai), to `onEnsureConversation()` `POST /api/conversations` call karke PostgreSQL mein ek `conversations` row banata hai (`title` = prompt ke first 60 chars, `documentId` = `activeDocument?.id ?? null`).
3. Browser `POST /api/chat` ko `{ messages, documentId, conversationId }` bhejta hai (`AbortController.signal` ke saath).

### Phase B: Server RAG & Streaming (`src/app/api/chat/route.ts`)
1. `requireAuth()` user verify karta hai; `chatRequestSchema.safeParse()` payload validate karta hai.
2. Agar `conversationId` hai, to user ka latest message `appendMessage()` se `messages` table mein save hota hai.
3. **Agar `documentId` active hai (RAG Mode):**
   - `generateEmbedding(userQuery)` (`src/lib/ai/embeddings.ts`):
     - Pehle in-memory **LRU/TTL cache** (max 200 entries, 30 min TTL) check karta hai.
     - Cache miss par `gemini-embedding-001` se 768-dim query vector banata hai.
   - `searchSimilarChunks(queryEmbedding, 5, documentId, 0, user.id)` (`src/lib/db/documents.ts`):
     - `pgvector` ke `<=>` cosine distance operator + HNSW index se **Top-5** sabse relevant chunks nikalta hai (`d.user_id = user.id` check ke saath).
   - **Confidence Thresholding (`RAG_SIMILARITY_THRESHOLD = 0.50`):**
     - Sirf wahi chunks rakhe jaate hain jinka `similarityScore >= 0.50`.
     - **Case 1 (`confidentChunks.length > 0`):** `buildRagSystemInstruction()` chunk text ko `sanitizeDocumentContent()` se clean karke `<document_context>` XML tags mein wrap karta hai aur model ko `[Source: <DocName>, Page <N>]` citations dene ko bolta hai.
     - **Case 2 (`0` confident chunks):** `buildAbstentionInstruction()` trigger hota hai — model ko strictly mana kar deta hai ki guess na kare aur clearly bole ki document mein yeh info nahi hai.
4. `streamGeminiChat()` (`src/lib/ai/gemini.ts`) `gemini-2.5-flash` se token stream start karta hai.
5. `POST /api/chat` stream ko ek `TransformStream` se pass karta hai:
   - Har chunk **turant** browser ko forward hota hai.
   - Saath-saath server par `assistantText` accumulate hota rehta hai, aur stream khatam hone par `flush()` ke andar `appendMessage()` poora assistant reply PostgreSQL `messages` table mein save kar deta hai.

### Phase C: Browser 60fps Rendering & Citations (`ChatContainer.tsx`, `StreamingBubble.tsx`, `MessageBubble.tsx`)
1. `reader.read()` + `TextDecoder("utf-8", { stream: true })` se bytes text mein decode hote hain.
2. Tokens pehle `bufferRef.current` mein collect hote hain (**0 React re-renders**).
3. `requestAnimationFrame` har ~16ms (60fps) par `setActiveStream(bufferRef.current)` call karta hai:
   - Sirf `<StreamingBubble>` re-render hota hai aur `<MarkdownContent>` live format dikhata hai.
   - Purane messages `<MessageList>` (`React.memo`) mein hain, isliye unka re-render count **0** rehta hai.
4. Stream complete hone par final reply `messages` array mein **ek baar** commit hota hai:
   - `MessageBubble` `parseCitations()` se `[Source: ..., Page N]` markers nikalta hai, prose se raw markers strip karta hai, `<MarkdownContent>` se bold/lists/code render karta hai, aur niche clickable **Sources** cards dikhata hai.
   - Kisi Source card par click karne par `SourceInspector` modal khul kar exact PDF chunk dikha deta hai.

---

## 6. Flow 5: Logout & Cross-Device Login

1. **Logout:** Navbar mein **Logout** click karne par `POST /api/auth/logout` `kl_session` cookie delete karta hai aur client state reset hokar `/login` par redirect hota hai.
2. **Dusre Device par Login:** Aap phone ya kisi aur laptop par `/login` se login karte hain → `kl_session` cookie milta hai → `GET /api/documents` aur `GET /api/conversations` PostgreSQL se aapki saari PDFs aur har PDF ki chats wapas load kar dete hain.

