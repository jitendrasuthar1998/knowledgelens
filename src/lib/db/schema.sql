-- KnowledgeLens Vector & Auth Database Schema (PostgreSQL + pgvector)

-- 1. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Users Table (Custom Auth)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Documents Metadata Table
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

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'chat';

CREATE INDEX IF NOT EXISTS documents_user_id_idx ON documents(user_id);

-- 4. Document Chunks Table with Vector(768) Column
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

-- 5. Fast Approximate Nearest Neighbor (ANN) HNSW Index for Cosine Distance (<=>)
CREATE INDEX IF NOT EXISTS document_chunks_embedding_hnsw_idx
ON document_chunks
USING hnsw (embedding vector_cosine_ops);

-- 6. Conversations Table (Cross-Device Chat History)
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'New Chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS conversations_user_id_idx
ON conversations(user_id, updated_at DESC);

-- 7. Messages Table
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS messages_conversation_id_idx
ON messages(conversation_id, created_at ASC);

-- 8. Embeddable Widget / Bot Configurations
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

CREATE INDEX IF NOT EXISTS bots_user_id_idx ON bots(user_id);
CREATE INDEX IF NOT EXISTS bots_public_key_idx ON bots(public_key);

-- 9. Widget Visitor Conversations & Analytics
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

CREATE INDEX IF NOT EXISTS widget_conversations_bot_idx
ON widget_conversations(bot_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS widget_messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES widget_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  was_answered BOOLEAN NOT NULL DEFAULT TRUE,
  top_similarity REAL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS widget_messages_unanswered_idx
ON widget_messages(conversation_id) WHERE was_answered = FALSE;

-- 10. Multi-Layer Widget Response & Semantic Cache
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
