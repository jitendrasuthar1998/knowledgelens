import { createHash, randomUUID } from "crypto";
import { initializeDatabase, query } from "./index";

export interface UnansweredQuestionItem {
  id: string;
  question: string;
  topSimilarity: number | null;
  pageUrl: string | null;
  country: string | null;
  city: string | null;
  createdAt: string;
}

export interface RecentQuestionItem {
  id: string;
  question: string;
  wasAnswered: boolean;
  topSimilarity: number | null;
  pageUrl: string | null;
  country: string | null;
  createdAt: string;
}

export interface BotAnalyticsSummary {
  totalQuestions: number;
  answeredQuestions: number;
  unansweredQuestions: number;
  resolutionRate: number;
  uniqueVisitors: number;
  recentUnanswered: UnansweredQuestionItem[];
  recentQuestions: RecentQuestionItem[];
}

export function hashVisitorIp(ip: string): string {
  const salt = process.env.JWT_SECRET || "knowledgelens-widget-salt";
  return createHash("sha256").update(`${ip}:${salt}`).digest("hex").slice(0, 32);
}

/**
 * Finds or creates a widget conversation for a given bot + anonymous visitor.
 */
export async function upsertWidgetConversation(input: {
  botId: string;
  visitorId: string;
  pageUrl?: string | null;
  country?: string | null;
  city?: string | null;
  ipHash?: string | null;
  userAgent?: string | null;
}): Promise<string> {
  await initializeDatabase();

  const existing = await query<{ id: string }>(
    `
    SELECT id
    FROM widget_conversations
    WHERE bot_id = $1::UUID AND visitor_id = $2
    ORDER BY updated_at DESC
    LIMIT 1;
    `,
    [input.botId, input.visitorId]
  );

  if (existing.rows[0]) {
    const convId = existing.rows[0].id;
    await query(
      `
      UPDATE widget_conversations
      SET page_url = COALESCE($2, page_url),
          country = COALESCE($3, country),
          city = COALESCE($4, city),
          updated_at = NOW()
      WHERE id = $1::UUID;
      `,
      [convId, input.pageUrl ?? null, input.country ?? null, input.city ?? null]
    );
    return convId;
  }

  const newId = randomUUID();
  await query(
    `
    INSERT INTO widget_conversations (
      id, bot_id, visitor_id, page_url, country, city, ip_hash, user_agent
    )
    VALUES ($1::UUID, $2::UUID, $3, $4, $5, $6, $7, $8);
    `,
    [
      newId,
      input.botId,
      input.visitorId,
      input.pageUrl ?? null,
      input.country ?? null,
      input.city ?? null,
      input.ipHash ?? null,
      input.userAgent ?? null,
    ]
  );

  return newId;
}

/**
 * Persists a visitor or assistant message for analytics & unanswered-question tracking.
 */
export async function logWidgetMessage(input: {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  wasAnswered: boolean;
  topSimilarity?: number | null;
}): Promise<void> {
  await initializeDatabase();

  await query(
    `
    INSERT INTO widget_messages (
      id, conversation_id, role, content, was_answered, top_similarity
    )
    VALUES ($1::UUID, $2::UUID, $3, $4, $5, $6);
    `,
    [
      randomUUID(),
      input.conversationId,
      input.role,
      input.content,
      input.wasAnswered,
      input.topSimilarity ?? null,
    ]
  );
}

/**
 * Returns aggregated widget analytics and unanswered questions for an owner's bot.
 */
export async function getBotAnalytics(
  botId: string,
  userId: string
): Promise<BotAnalyticsSummary | null> {
  await initializeDatabase();

  const ownerCheck = await query<{ id: string }>(
    `SELECT id FROM bots WHERE id = $1::UUID AND user_id = $2::UUID LIMIT 1;`,
    [botId, userId]
  );
  if (ownerCheck.rows.length === 0) {
    return null;
  }

  const statsRes = await query<{
    totalQuestions: string;
    answeredQuestions: string;
    unansweredQuestions: string;
    uniqueVisitors: string;
  }>(
    `
    SELECT
      COUNT(wm.id) FILTER (WHERE wm.role = 'user') AS "totalQuestions",
      COUNT(wm.id) FILTER (WHERE wm.role = 'user' AND wm.was_answered = TRUE) AS "answeredQuestions",
      COUNT(wm.id) FILTER (WHERE wm.role = 'user' AND wm.was_answered = FALSE) AS "unansweredQuestions",
      COUNT(DISTINCT wc.visitor_id) AS "uniqueVisitors"
    FROM widget_conversations wc
    LEFT JOIN widget_messages wm ON wm.conversation_id = wc.id
    WHERE wc.bot_id = $1::UUID;
    `,
    [botId]
  );

  const stats = statsRes.rows[0];
  const totalQuestions = Number(stats?.totalQuestions ?? 0);
  const answeredQuestions = Number(stats?.answeredQuestions ?? 0);
  const unansweredQuestions = Number(stats?.unansweredQuestions ?? 0);
  const uniqueVisitors = Number(stats?.uniqueVisitors ?? 0);
  const resolutionRate =
    totalQuestions > 0
      ? Math.round((answeredQuestions / totalQuestions) * 100)
      : 100;

  const unansweredRes = await query<{
    id: string;
    question: string;
    topSimilarity: number | null;
    pageUrl: string | null;
    country: string | null;
    city: string | null;
    createdAt: Date | string;
  }>(
    `
    SELECT
      wm.id,
      wm.content AS question,
      wm.top_similarity AS "topSimilarity",
      wc.page_url AS "pageUrl",
      wc.country,
      wc.city,
      wm.created_at AS "createdAt"
    FROM widget_messages wm
    INNER JOIN widget_conversations wc ON wc.id = wm.conversation_id
    WHERE wc.bot_id = $1::UUID
      AND wm.role = 'user'
      AND wm.was_answered = FALSE
    ORDER BY wm.created_at DESC
    LIMIT 20;
    `,
    [botId]
  );

  const recentRes = await query<{
    id: string;
    question: string;
    wasAnswered: boolean;
    topSimilarity: number | null;
    pageUrl: string | null;
    country: string | null;
    createdAt: Date | string;
  }>(
    `
    SELECT
      wm.id,
      wm.content AS question,
      wm.was_answered AS "wasAnswered",
      wm.top_similarity AS "topSimilarity",
      wc.page_url AS "pageUrl",
      wc.country,
      wm.created_at AS "createdAt"
    FROM widget_messages wm
    INNER JOIN widget_conversations wc ON wc.id = wm.conversation_id
    WHERE wc.bot_id = $1::UUID
      AND wm.role = 'user'
    ORDER BY wm.created_at DESC
    LIMIT 20;
    `,
    [botId]
  );

  const toIso = (val: Date | string) =>
    val instanceof Date ? val.toISOString() : String(val);

  return {
    totalQuestions,
    answeredQuestions,
    unansweredQuestions,
    resolutionRate,
    uniqueVisitors,
    recentUnanswered: unansweredRes.rows.map((r) => ({
      ...r,
      createdAt: toIso(r.createdAt),
    })),
    recentQuestions: recentRes.rows.map((r) => ({
      ...r,
      createdAt: toIso(r.createdAt),
    })),
  };
}

