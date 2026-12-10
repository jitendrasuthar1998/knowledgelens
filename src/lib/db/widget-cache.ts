import { randomUUID } from "crypto";
import { initializeDatabase, query } from "./index";

export const SEMANTIC_CACHE_THRESHOLD = 0.92;

export function normalizeCacheQuestion(question: string): string {
  return question
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[?.!]+$/, "")
    .trim();
}

/**
 * Tier 1: Exact normalized question cache lookup (~10ms, 0 embedding + 0 LLM cost).
 */
export async function findExactCachedAnswer(
  botId: string,
  normalizedQuestion: string
): Promise<string | null> {
  if (!normalizedQuestion) return null;
  await initializeDatabase();

  const res = await query<{ id: string; answer: string }>(
    `
    SELECT id, answer
    FROM widget_response_cache
    WHERE bot_id = $1::UUID AND normalized_question = $2
    LIMIT 1;
    `,
    [botId, normalizedQuestion]
  );

  const row = res.rows[0];
  if (!row) return null;

  query(
    `UPDATE widget_response_cache SET hit_count = hit_count + 1 WHERE id = $1::UUID;`,
    [row.id]
  ).catch(() => {});

  return row.answer;
}

/**
 * Tier 2: Semantic similarity cache lookup via pgvector (>= 0.92 cosine similarity).
 */
export async function findSemanticCachedAnswer(
  botId: string,
  embedding: number[],
  threshold = SEMANTIC_CACHE_THRESHOLD
): Promise<{ answer: string; similarity: number } | null> {
  await initializeDatabase();

  const vectorStr = `[${embedding.join(",")}]`;
  const res = await query<{ id: string; answer: string; similarity: number }>(
    `
    SELECT
      id,
      answer,
      1 - (question_embedding <=> $2::vector) AS similarity
    FROM widget_response_cache
    WHERE bot_id = $1::UUID
      AND (1 - (question_embedding <=> $2::vector)) >= $3
    ORDER BY question_embedding <=> $2::vector ASC
    LIMIT 1;
    `,
    [botId, vectorStr, threshold]
  );

  const row = res.rows[0];
  if (!row) return null;

  query(
    `UPDATE widget_response_cache SET hit_count = hit_count + 1 WHERE id = $1::UUID;`,
    [row.id]
  ).catch(() => {});

  return { answer: row.answer, similarity: row.similarity };
}

/**
 * Saves a standalone grounded answer to the widget cache.
 */
export async function saveCachedAnswer(input: {
  botId: string;
  normalizedQuestion: string;
  embedding: number[];
  answer: string;
}): Promise<void> {
  if (!input.normalizedQuestion || !input.answer.trim()) return;
  await initializeDatabase();

  const vectorStr = `[${input.embedding.join(",")}]`;
  await query(
    `
    INSERT INTO widget_response_cache (
      id, bot_id, normalized_question, question_embedding, answer
    )
    VALUES ($1::UUID, $2::UUID, $3, $4::vector, $5)
    ON CONFLICT (bot_id, normalized_question)
    DO UPDATE SET
      question_embedding = EXCLUDED.question_embedding,
      answer = EXCLUDED.answer;
    `,
    [
      randomUUID(),
      input.botId,
      input.normalizedQuestion,
      vectorStr,
      input.answer,
    ]
  );
}

/**
 * Invalidates all cached widget answers for an owner when their PDFs change.
 */
export async function invalidateBotCacheForUser(userId: string): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  await initializeDatabase();

  await query(
    `
    DELETE FROM widget_response_cache
    WHERE bot_id IN (SELECT id FROM bots WHERE user_id = $1::UUID);
    `,
    [userId]
  );
}

