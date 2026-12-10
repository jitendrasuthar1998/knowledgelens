import { NextRequest, NextResponse } from "next/server";
import { getBotByPublicKey } from "@/lib/db/bots";
import { widgetChatRequestSchema } from "@/lib/validation/bot";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import {
  streamGeminiChat,
  normalizeSearchQueryToEnglish,
  formatGeminiError,
  STREAM_ERROR_PREFIX,
} from "@/lib/ai/gemini";
import { generateEmbedding } from "@/lib/ai/embeddings";
import { searchSimilarChunks } from "@/lib/db/documents";
import {
  hashVisitorIp,
  upsertWidgetConversation,
  logWidgetMessage,
} from "@/lib/db/widget-analytics";
import {
  normalizeCacheQuestion,
  findExactCachedAnswer,
  findSemanticCachedAnswer,
  saveCachedAnswer,
} from "@/lib/db/widget-cache";
import {
  buildRagSystemInstruction,
  buildAbstentionInstruction,
  RAG_SIMILARITY_THRESHOLD,
} from "@/lib/ai/rag";
import { ChatErrorResponse } from "@/types/chat";

function resolveCallerOrigin(req: NextRequest): string | null {
  const originHeader = req.headers.get("origin");
  if (originHeader) {
    try {
      return new URL(originHeader).origin;
    } catch {
      return null;
    }
  }

  const refererHeader = req.headers.get("referer");
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin;
    } catch {
      return null;
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json<ChatErrorResponse>(
        {
          error: "Service Unavailable",
          message: "Database is not configured.",
          statusCode: 503,
        },
        { status: 503 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json<ChatErrorResponse>(
        {
          error: "Bad Request",
          message: "Request body must be valid JSON.",
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    const validation = widgetChatRequestSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json<ChatErrorResponse>(
        {
          error: "Unprocessable Entity",
          message:
            validation.error.issues[0]?.message || "Invalid request payload.",
          statusCode: 422,
        },
        { status: 422 }
      );
    }

    const { botKey, messages, visitorId, pageUrl } = validation.data;

    // 1. Lookup bot configuration
    const bot = await getBotByPublicKey(botKey);
    if (!bot) {
      return NextResponse.json<ChatErrorResponse>(
        {
          error: "Not Found",
          message: "Widget not found.",
          statusCode: 404,
        },
        { status: 404 }
      );
    }

    if (!bot.isActive) {
      return NextResponse.json<ChatErrorResponse>(
        {
          error: "Forbidden",
          message: "This widget is currently paused by its owner.",
          statusCode: 403,
        },
        { status: 403 }
      );
    }

    // 2. Origin / Allowed-Domain Whitelist Check
    // Always allow KnowledgeLens's own origin (for dashboard live preview)
    if (bot.allowedOrigins.length > 0) {
      const callerOrigin = resolveCallerOrigin(req);
      const selfOrigin = req.nextUrl.origin;
      const isAllowed =
        callerOrigin !== null &&
        (callerOrigin === selfOrigin ||
          bot.allowedOrigins.includes(callerOrigin));

      if (!isAllowed) {
        return NextResponse.json<ChatErrorResponse>(
          {
            error: "Forbidden",
            message: "This domain is not authorized to use this widget.",
            statusCode: 403,
          },
          { status: 403 }
        );
      }
    }

    // 3. IP-based Rate Limit (20 messages / minute per widget per IP)
    const ip = getClientIp(req);
    const rateLimit = checkRateLimit(
      `widget-chat:${bot.publicKey}:${ip}`,
      20,
      60_000
    );
    if (!rateLimit.allowed) {
      return rateLimitResponse(
        rateLimit.retryAfterSeconds,
        `Too many messages. Please wait ${rateLimit.retryAfterSeconds}s before trying again.`
      );
    }

    // 4. Multi-layer cache + Owner-scoped multi-PDF semantic retrieval
    const latestUserMessage = messages[messages.length - 1].content;
    const isStandalone = messages.length === 1;
    const normalizedQuestion = isStandalone
      ? normalizeCacheQuestion(latestUserMessage)
      : "";

    const country =
      req.headers.get("x-vercel-ip-country") ||
      req.headers.get("cf-ipcountry") ||
      null;
    const city = req.headers.get("x-vercel-ip-city") || null;
    const userAgent = req.headers.get("user-agent")?.slice(0, 250) || null;
    const ipHash = hashVisitorIp(ip);

    const logCachedInteraction = (cachedAnswer: string, similarity: number) => {
      upsertWidgetConversation({
        botId: bot.id,
        visitorId: visitorId || ipHash,
        pageUrl: pageUrl || req.headers.get("referer") || null,
        country,
        city,
        ipHash,
        userAgent,
      })
        .then(async (convId) => {
          await logWidgetMessage({
            conversationId: convId,
            role: "user",
            content: latestUserMessage,
            wasAnswered: true,
            topSimilarity: similarity,
          });
          await logWidgetMessage({
            conversationId: convId,
            role: "assistant",
            content: cachedAnswer,
            wasAnswered: true,
            topSimilarity: similarity,
          });
        })
        .catch(() => {});
    };

    // Tier 1: Exact-Match Cache (0 embedding + 0 LLM cost)
    if (isStandalone && normalizedQuestion) {
      const exactAnswer = await findExactCachedAnswer(
        bot.id,
        normalizedQuestion
      );
      if (exactAnswer) {
        logCachedInteraction(exactAnswer, 1.0);
        return new Response(exactAnswer, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Content-Type-Options": "nosniff",
            "X-KnowledgeLens-Cache": "exact-hit",
          },
        });
      }
    }

    const retrievalQuery = await normalizeSearchQueryToEnglish(
      latestUserMessage
    );
    const queryEmbedding = await generateEmbedding(retrievalQuery);

    // Tier 2: Semantic Cache (>= 0.92 cosine similarity, 0 LLM cost)
    if (isStandalone && normalizedQuestion) {
      const semanticHit = await findSemanticCachedAnswer(
        bot.id,
        queryEmbedding
      );
      if (semanticHit) {
        logCachedInteraction(semanticHit.answer, semanticHit.similarity);
        return new Response(semanticHit.answer, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Content-Type-Options": "nosniff",
            "X-KnowledgeLens-Cache": "semantic-hit",
          },
        });
      }
    }

    const rawChunks = await searchSimilarChunks(
      queryEmbedding,
      5,
      undefined,
      0,
      bot.userId,
      "widget"
    );

    const confidentChunks = rawChunks.filter(
      (chunk) => chunk.similarityScore >= RAG_SIMILARITY_THRESHOLD
    );
    const wasAnswered = confidentChunks.length > 0;
    const topSimilarity =
      rawChunks.length > 0 ? rawChunks[0].similarityScore : null;

    const systemInstruction = wasAnswered
      ? buildRagSystemInstruction(confidentChunks)
      : buildAbstentionInstruction(`${bot.name}'s knowledge base`);

    // 4b. Persist visitor conversation + user question asynchronously
    const widgetConvPromise = upsertWidgetConversation({
      botId: bot.id,
      visitorId: visitorId || ipHash,
      pageUrl: pageUrl || req.headers.get("referer") || null,
      country,
      city,
      ipHash,
      userAgent,
    })
      .then(async (convId) => {
        await logWidgetMessage({
          conversationId: convId,
          role: "user",
          content: latestUserMessage,
          wasAnswered,
          topSimilarity,
        });
        return convId;
      })
      .catch((err) => {
        console.error("[Widget Analytics] Failed to log visitor message:", err);
        return null;
      });

    // 5. Stream grounded response
    const stream = await streamGeminiChat(
      messages,
      req.signal,
      systemInstruction
    );

    const decoder = new TextDecoder("utf-8");
    let assistantText = "";
    const loggedStream = stream.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          assistantText += decoder.decode(chunk, { stream: true });
          controller.enqueue(chunk);
        },
        async flush() {
          assistantText += decoder.decode();
          const hasStreamError = assistantText.includes(STREAM_ERROR_PREFIX);
          const cleanText = assistantText.split(STREAM_ERROR_PREFIX)[0].trim();
          const convId = await widgetConvPromise;
          if (convId && cleanText) {
            await logWidgetMessage({
              conversationId: convId,
              role: "assistant",
              content: cleanText,
              wasAnswered,
              topSimilarity,
            }).catch((err) => {
              console.error(
                "[Widget Analytics] Failed to log assistant reply:",
                err
              );
            });
          }

          if (
            isStandalone &&
            normalizedQuestion &&
            wasAnswered &&
            !hasStreamError &&
            cleanText
          ) {
            saveCachedAnswer({
              botId: bot.id,
              normalizedQuestion,
              embedding: queryEmbedding,
              answer: cleanText,
            }).catch((err) => {
              console.error("[Widget Cache] Failed to cache answer:", err);
            });
          }
        },
      })
    );

    return new Response(loggedStream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: unknown) {
    const formatted = formatGeminiError(error);
    const err = error as Error & { statusCode?: number };
    const statusCode = err.statusCode || formatted.statusCode;
    const message =
      statusCode === 500 && err.message ? err.message : formatted.message;

    return NextResponse.json<ChatErrorResponse>(
      {
        error:
          statusCode === 503
            ? "Service Unavailable"
            : statusCode === 429
            ? "Too Many Requests"
            : "Internal Server Error",
        message,
        statusCode,
      },
      { status: statusCode }
    );
  }
}

