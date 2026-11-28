import { query, initializeDatabase } from "./index";
import { ChatMessage } from "@/types/chat";

export interface ConversationSummary {
  id: string;
  userId: string;
  documentId: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationWithMessages {
  conversation: ConversationSummary;
  messages: ChatMessage[];
}

function toIsoString(val: Date | string): string {
  return val instanceof Date ? val.toISOString() : String(val);
}

/**
 * Lists all conversations belonging to a user, ordered by most recently updated.
 */
export async function listConversations(
  userId: string
): Promise<ConversationSummary[]> {
  const result = await query<{
    id: string;
    userId: string;
    documentId: string | null;
    title: string;
    createdAt: Date | string;
    updatedAt: Date | string;
  }>(
    `
    SELECT
      id,
      user_id AS "userId",
      document_id AS "documentId",
      title,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM conversations
    WHERE user_id = $1::UUID
    ORDER BY updated_at DESC;
    `,
    [userId]
  );

  return result.rows.map((row) => ({
    ...row,
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt),
  }));
}

/**
 * Creates a new conversation owned by userId.
 */
export async function createConversation(params: {
  userId: string;
  documentId?: string | null;
  title?: string;
}): Promise<ConversationSummary> {
  await initializeDatabase();

  const id = crypto.randomUUID();
  const title = (params.title || "New Chat").trim().slice(0, 120) || "New Chat";

  const result = await query<{
    id: string;
    userId: string;
    documentId: string | null;
    title: string;
    createdAt: Date | string;
    updatedAt: Date | string;
  }>(
    `
    INSERT INTO conversations (id, user_id, document_id, title)
    VALUES ($1::UUID, $2::UUID, $3::UUID, $4)
    RETURNING
      id,
      user_id AS "userId",
      document_id AS "documentId",
      title,
      created_at AS "createdAt",
      updated_at AS "updatedAt";
    `,
    [id, params.userId, params.documentId ?? null, title]
  );

  const row = result.rows[0];
  return {
    ...row,
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt),
  };
}

/**
 * Retrieves a conversation and its ordered messages, enforcing user_id ownership.
 */
export async function getConversationWithMessages(
  conversationId: string,
  userId: string
): Promise<ConversationWithMessages | null> {
  const convResult = await query<{
    id: string;
    userId: string;
    documentId: string | null;
    title: string;
    createdAt: Date | string;
    updatedAt: Date | string;
  }>(
    `
    SELECT
      id,
      user_id AS "userId",
      document_id AS "documentId",
      title,
      created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM conversations
    WHERE id = $1::UUID AND user_id = $2::UUID;
    `,
    [conversationId, userId]
  );

  if (convResult.rows.length === 0) return null;

  const msgResult = await query<{
    id: string;
    role: "user" | "assistant";
    content: string;
    createdAt: Date | string;
  }>(
    `
    SELECT
      id,
      role,
      content,
      created_at AS "createdAt"
    FROM messages
    WHERE conversation_id = $1::UUID
    ORDER BY created_at ASC;
    `,
    [conversationId]
  );

  const convRow = convResult.rows[0];
  return {
    conversation: {
      ...convRow,
      createdAt: toIsoString(convRow.createdAt),
      updatedAt: toIsoString(convRow.updatedAt),
    },
    messages: msgResult.rows.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: toIsoString(m.createdAt),
    })),
  };
}

/**
 * Appends a message to a user-owned conversation and bumps its updated_at timestamp.
 * Returns null if the conversation does not exist or is not owned by userId.
 */
export async function appendMessage(params: {
  conversationId: string;
  userId: string;
  role: "user" | "assistant";
  content: string;
}): Promise<ChatMessage | null> {
  const ownerCheck = await query<{ id: string }>(
    `
    UPDATE conversations
    SET updated_at = NOW()
    WHERE id = $1::UUID AND user_id = $2::UUID
    RETURNING id;
    `,
    [params.conversationId, params.userId]
  );

  if (ownerCheck.rows.length === 0) return null;

  const id = crypto.randomUUID();
  const result = await query<{
    id: string;
    role: "user" | "assistant";
    content: string;
    createdAt: Date | string;
  }>(
    `
    INSERT INTO messages (id, conversation_id, role, content)
    VALUES ($1::UUID, $2::UUID, $3, $4)
    RETURNING id, role, content, created_at AS "createdAt";
    `,
    [id, params.conversationId, params.role, params.content]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: toIsoString(row.createdAt),
  };
}

/**
 * Deletes a conversation and cascades deletion of its messages (owner only).
 */
export async function deleteConversation(
  conversationId: string,
  userId: string
): Promise<boolean> {
  const result = await query<{ id: string }>(
    `
    DELETE FROM conversations
    WHERE id = $1::UUID AND user_id = $2::UUID
    RETURNING id;
    `,
    [conversationId, userId]
  );

  return result.rows.length > 0;
}

