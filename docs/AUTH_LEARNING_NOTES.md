# KnowledgeLens — Authentication & Security Learning Notes

This journal captures the core backend, security, and architectural concepts behind implementing custom authentication and cross-device persistence in Next.js + PostgreSQL (directly transferable to any MERN stack project).

---

## 1. Encryption vs. Hashing (Password Storage)
- **Encryption (Two-way):** Data can be decrypted back to plaintext using a key. **Never** use encryption for passwords—if the key leaks, every user's password is compromised.
- **Hashing (One-way):** Deterministic mathematical transformation (`password -> digest`) that cannot be reversed.
- **Why Salting Matters:** Without a salt, two users with `"password123"` produce the exact same hash, making **Rainbow Table** attacks trivial. `bcryptjs` automatically generates a unique random 128-bit salt per password and embeds it inside the output string (`$2a$12$<salt><hash>`).
- **Work Factor (Cost = 12):** Standard SHA-256 is too fast (billions of hashes/sec on GPUs). `bcrypt` is intentionally slow and memory-hard, making brute-force attacks prohibitively expensive.

---

## 2. JWT Storage: `httpOnly` Cookie vs. `localStorage`
In many beginner MERN tutorials, JWTs are saved in `localStorage` and attached via `Authorization: Bearer <token>`.

| Aspect | `localStorage` | `httpOnly` Cookie (Production Standard) |
|---|---|---|
| **XSS (Cross-Site Scripting)** | **Vulnerable** — any injected JS (`window.localStorage`) can steal the token | **Protected** — `httpOnly: true` blocks all client JS access |
| **CSRF (Cross-Site Request Forgery)** | Immune (not auto-sent) | Mitigated with `sameSite: "lax"` (or `"strict"`) |
| **SSR / Server Components** | Unavailable on initial server render | Available on server via `cookies()` |
| **Developer Ergonomics** | Manual `headers` on every `fetch` | Browser attaches cookie automatically |

**Key Takeaway:** Storing signed JWTs in `httpOnly`, `sameSite: "lax"`, `secure` (in production) cookies gives both stateless scalability and strong XSS protection.

---

## 3. Why `jose` instead of `jsonwebtoken` in Next.js?
- `jsonwebtoken` relies on legacy Node.js `crypto` APIs that do not work in Web Standard / Edge runtimes (such as Next.js Middleware).
- `jose` is built on standard Web Crypto APIs (`crypto.subtle`), is zero-dependency, TypeScript-native, and runs identically in Node.js Route Handlers and Next.js Edge Middleware.

---

## 4. Stateless JWT vs. Stateful Database Sessions
- **Stateless JWT:** User claims (`sub`, `email`, `name`) are cryptographically signed inside the token. The server verifies the signature using `AUTH_SECRET` without hitting the database on every request.
  - *Trade-off:* Fast and zero DB lookup per request, but a token remains valid until expiry (`exp`) unless you maintain a blocklist or short expiry + refresh tokens.
- **Stateful Sessions:** A random opaque session ID is stored in a `sessions` table (or Redis) and sent in the cookie.
  - *Trade-off:* Allows instant server-side revocation ("Log out of all devices"), at the cost of a DB/Redis lookup per request.

---

## 5. Authentication vs. Authorization (Preventing IDOR)
- **Authentication (401 Unauthorized):** *"Who are you?"* — Verifying the `kl_session` JWT cookie.
- **Authorization (403 Forbidden / 404 Not Found):** *"Are you allowed to touch this resource?"*
- **IDOR (Insecure Direct Object Reference):** A classic vulnerability where User A calls `DELETE /api/documents/<user-b-doc-id>` and succeeds because the backend only checked `if (!user)` instead of checking ownership.
- **Fix:** Always scope queries to the authenticated user:
  ```sql
  DELETE FROM documents WHERE id = $1::UUID AND user_id = $2::UUID;
  ```
  And in RAG vector search (`searchSimilarChunks`), filter chunks by joining or matching `user_id` so User A can never retrieve embeddings from User B's private PDFs.

---

## 6. Security Hygiene & Common Pitfalls
1. **User Enumeration Prevention:** On login failure, always return a generic `"Invalid email or password."` (`401`) rather than `"Email not found"` vs `"Wrong password"`.
2. **Email Normalization:** Always `trim().toLowerCase()` emails on both signup and login so `User@Example.com` and `user@example.com` don't create duplicate accounts or fail login.
3. **Never Trust Client `userId`:** Never accept `userId` from `req.body`. Always derive `userId` strictly from the server-verified JWT (`getCurrentUser()`).
4. **Runtime Input Validation:** Use Zod on `/api/auth/signup` and `/api/auth/login` to enforce length bounds (e.g., max 72 bytes for bcrypt—bcrypt silently truncates passwords beyond 72 bytes!) and valid email format.

---

## 7. MERN / Backend Interview Quick-Reference
- **Q: Why not store JWT in `localStorage`?**  
  *A: Any XSS script can read `localStorage` and exfiltrate the token. An `httpOnly` cookie cannot be accessed by JavaScript.*
- **Q: What happens if `AUTH_SECRET` is leaked or rotated?**  
  *A: Anyone with `AUTH_SECRET` can forge valid JWTs. Rotating it invalidates all existing stateless tokens immediately.*
- **Q: Why does `bcrypt` have a 72-byte input limit?**  
  *A: The Blowfish cipher underlying bcrypt only uses the first 72 bytes of the password; longer passwords should be capped or pre-hashed safely.*
- **Q: How do you prevent User A from reading User B's documents or chats?**  
  *A: Enforce `user_id = currentUser.id` in every SQL `SELECT`, `UPDATE`, and `DELETE` query (or PostgreSQL Row-Level Security).*

