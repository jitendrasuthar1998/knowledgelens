import { Pool, QueryResult, QueryResultRow } from "pg";

let pool: Pool | null = null;
let isInitialized = false;
// Prevents concurrent init calls from racing each other
let initializationPromise: Promise<void> | null = null;

/**
 * Returns a singleton connection pool to PostgreSQL.
 * Uses longer timeouts suitable for cloud databases (Supabase, Neon)
 * which may have cold-start latency on idle connections.
 */
export function getDbPool(): Pool {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString || connectionString.trim() === "" || connectionString.includes("your_password_here")) {
    throw new Error(
      "DATABASE_URL is not configured. Please add a valid PostgreSQL connection string to your .env file."
    );
  }

  // Cloud databases (Neon, Supabase) require SSL
  const isCloudDb =
    connectionString.includes("neon.tech") ||
    connectionString.includes("supabase") ||
    connectionString.includes("sslmode=require");

  pool = new Pool({
    connectionString,
    ssl: isCloudDb ? { rejectUnauthorized: false } : undefined,
    max: 5,                        // Keep pool small for serverless / free-tier
    idleTimeoutMillis: 60000,      // Keep idle connections alive longer
    connectionTimeoutMillis: 15000, // 15s — enough for Supabase cold-start
    allowExitOnIdle: false,
  });

  pool.on("error", (err) => {
    console.error("[DB] Unexpected error on idle PostgreSQL client:", err.message);
  });

  return pool;
}

/**
 * Executes a parameterized SQL query against the connection pool.
 */
export async function query<R extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<R>> {
  const db = getDbPool();
  return db.query<R>(text, params);
}

/**
 * Ensures the pgvector extension + schema tables exist.
 * - Protected by a singleton promise so concurrent requests don't race.
 * - If the DB tables already exist (Supabase setup), this is a no-op after first run.
 * - Does NOT block query() — only called explicitly from upload & search routes.
 */
export async function initializeDatabase(): Promise<void> {
  // Already done — fast path
  if (isInitialized) return;

  // If another concurrent call is already initializing, wait for it
  if (initializationPromise) {
    return initializationPromise;
  }

    initializationPromise = (async () => {
      const db = getDbPool();
      try {
        await db.query(`CREATE EXTENSION IF NOT EXISTS vector;`);

        await db.query(`
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        CREATE TABLE IF NOT EXISTS documents (
          id UUID PRIMARY KEY,
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          size INTEGER NOT NULL,
          page_count INTEGER NOT NULL,
          chunk_count INTEGER NOT NULL,
          extracted_characters INTEGER NOT NULL,
          purpose TEXT NOT NULL DEFAULT 'chat',
          uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        ALTER TABLE documents
        ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
      `);

        await db.query(`
        ALTER TABLE documents
        ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'chat';
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS documents_user_id_idx
        ON documents(user_id);
      `);

        await db.query(`
        CREATE TABLE IF NOT EXISTS document_chunks (
          id UUID PRIMARY KEY,
          document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
          document_name TEXT NOT NULL,
          chunk_index INTEGER NOT NULL,
          content TEXT NOT NULL,
          page_number INTEGER NOT NULL,
          character_count INTEGER NOT NULL,
          token_estimate INTEGER NOT NULL,
          embedding vector(768) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS document_chunks_embedding_hnsw_idx
        ON document_chunks
        USING hnsw (embedding vector_cosine_ops);
      `);

        await db.query(`
        CREATE TABLE IF NOT EXISTS conversations (
          id UUID PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
          title TEXT NOT NULL DEFAULT 'New Chat',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS conversations_user_id_idx
        ON conversations(user_id, updated_at DESC);
      `);

        await db.query(`
        CREATE TABLE IF NOT EXISTS messages (
          id UUID PRIMARY KEY,
          conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS messages_conversation_id_idx
        ON messages(conversation_id, created_at ASC);
      `);

        await db.query(`
        CREATE TABLE IF NOT EXISTS bots (
          id UUID PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          public_key TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL DEFAULT 'AI Assistant',
          welcome_message TEXT NOT NULL DEFAULT 'Hi! How can I help you today?',
          primary_color TEXT NOT NULL DEFAULT '#18181b',
          allowed_origins TEXT[] NOT NULL DEFAULT '{}',
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS bots_user_id_idx
        ON bots(user_id);
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS bots_public_key_idx
        ON bots(public_key);
      `);

        await db.query(`
        CREATE TABLE IF NOT EXISTS widget_conversations (
          id UUID PRIMARY KEY,
          bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
          visitor_id TEXT NOT NULL,
          page_url TEXT,
          country TEXT,
          city TEXT,
          ip_hash TEXT,
          user_agent TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS widget_conversations_bot_idx
        ON widget_conversations(bot_id, updated_at DESC);
      `);

        await db.query(`
        CREATE TABLE IF NOT EXISTS widget_messages (
          id UUID PRIMARY KEY,
          conversation_id UUID NOT NULL REFERENCES widget_conversations(id) ON DELETE CASCADE,
          role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
          content TEXT NOT NULL,
          was_answered BOOLEAN NOT NULL DEFAULT TRUE,
          top_similarity REAL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS widget_messages_unanswered_idx
        ON widget_messages(conversation_id) WHERE was_answered = FALSE;
      `);

        await db.query(`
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
      `);

        await db.query(`
        CREATE INDEX IF NOT EXISTS widget_cache_embedding_hnsw_idx
        ON widget_response_cache
        USING hnsw (question_embedding vector_cosine_ops);
      `);

      isInitialized = true;
      console.log("[DB] ✅ PostgreSQL + pgvector schema ready.");
    } catch (err: unknown) {
      const error = err as Error;
      // Reset so the next request can retry
      initializationPromise = null;
      console.error("[DB] ❌ Schema initialization failed:", error.message);
      throw new Error(`Database schema initialization failed: ${error.message}`);
    }
  }) ();

  return initializationPromise;
}

