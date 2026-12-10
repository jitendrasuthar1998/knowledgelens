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
} from "@/lib/ai/gemini";
import { generateEmbedding } from "@/lib/ai/embeddings";
import { searchSimilarChunks } from "@/lib/db/documents";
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

    const { botKey, messages } = validation.data;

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

    // 4. Owner-scoped multi-PDF semantic retrieval (documentId = undefined)
    const latestUserMessage = messages[messages.length - 1].content;
    const retrievalQuery = await normalizeSearchQueryToEnglish(
      latestUserMessage
    );
    const queryEmbedding = await generateEmbedding(retrievalQuery);
    const rawChunks = await searchSimilarChunks(
      queryEmbedding,
      5,
      undefined,
      0,
      bot.userId
    );

    const confidentChunks = rawChunks.filter(
      (chunk) => chunk.similarityScore >= RAG_SIMILARITY_THRESHOLD
    );

    const systemInstruction =
      confidentChunks.length > 0
        ? buildRagSystemInstruction(confidentChunks)
        : buildAbstentionInstruction(`${bot.name}'s knowledge base`);

    // 5. Stream grounded response
    const stream = await streamGeminiChat(
      messages,
      req.signal,
      systemInstruction
    );

    return new Response(stream, {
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

