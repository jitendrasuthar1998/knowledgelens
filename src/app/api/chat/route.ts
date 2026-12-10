import { NextRequest, NextResponse } from "next/server";
import { chatRequestSchema } from "@/lib/validation/chat";
import {
  streamGeminiChat,
  normalizeSearchQueryToEnglish,
  formatGeminiError,
  STREAM_ERROR_PREFIX,
} from "@/lib/ai/gemini";
import { generateEmbedding } from "@/lib/ai/embeddings";
import { searchSimilarChunks } from "@/lib/db/documents";
import { appendMessage } from "@/lib/db/conversations";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { isDemoEmail } from "@/lib/demo/seed";
import {
  buildRagSystemInstruction,
  buildAbstentionInstruction,
  RAG_SIMILARITY_THRESHOLD,
} from "@/lib/ai/rag";
import { ChatErrorResponse } from "@/types/chat";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const isDemo = isDemoEmail(user.email);

    const rateLimit = isDemo
      ? checkRateLimit(`demo-chat:${getClientIp(req)}`, 5, 15 * 60_000)
      : checkRateLimit(`chat:${user.id}`, 20, 60_000);
    if (!rateLimit.allowed) {
      return rateLimitResponse(
        rateLimit.retryAfterSeconds,
        isDemo
          ? `Demo limit reached (5 messages / 15 min). Sign up free for higher limits, or wait ${rateLimit.retryAfterSeconds}s.`
          : `Rate limit exceeded. Please wait ${rateLimit.retryAfterSeconds}s before sending more messages.`
      );
    }

    // 1. Safe JSON parsing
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

    // 2. Runtime Schema Validation via Zod
    const validationResult = chatRequestSchema.safeParse(rawBody);

    if (!validationResult.success) {
      const firstErrorMessage =
        validationResult.error.issues[0]?.message || "Invalid request payload.";

      return NextResponse.json<ChatErrorResponse>(
        {
          error: "Unprocessable Entity",
          message: firstErrorMessage,
          statusCode: 422,
        },
        { status: 422 }
      );
    }

    const { messages, documentId, conversationId } = validationResult.data;
    const latestUserMessage = messages[messages.length - 1].content;

    // 3. Run user message persistence and RAG retrieval in parallel to minimize TTFT
    const saveUserMessagePromise =
      !isDemo && conversationId && process.env.DATABASE_URL
        ? appendMessage({
            conversationId,
            userId: user.id,
            role: "user",
            content: latestUserMessage,
          }).catch((dbErr) => {
            console.error("[Chat] Failed to persist user message:", dbErr);
            return null;
          })
        : Promise.resolve(null);

    const resolveRagInstructionPromise = async (): Promise<string> => {
      if (!process.env.DATABASE_URL) {
        throw new Error("Database is not configured for document retrieval.");
      }

      const retrievalQuery = await normalizeSearchQueryToEnglish(
        latestUserMessage
      );
      const queryEmbedding = await generateEmbedding(retrievalQuery);
      const rawChunks = await searchSimilarChunks(
        queryEmbedding,
        5,
        documentId,
        0,
        user.id
      );

      const confidentChunks = rawChunks.filter(
        (chunk) => chunk.similarityScore >= RAG_SIMILARITY_THRESHOLD
      );

      if (confidentChunks.length > 0) {
        return buildRagSystemInstruction(confidentChunks);
      }

      const docName = rawChunks[0]?.documentName;
      return buildAbstentionInstruction(docName);
    };

    const [, systemInstruction] = await Promise.all([
      saveUserMessagePromise,
      resolveRagInstructionPromise(),
    ]);

    // 4. Stream grounded response from Gemini
    const stream = await streamGeminiChat(messages, req.signal, systemInstruction);

    // Persist assistant response after stream completes when conversationId is provided
    const outputStream =
      !isDemo && conversationId && process.env.DATABASE_URL
        ? (() => {
            const decoder = new TextDecoder("utf-8");
            let assistantText = "";
            return stream.pipeThrough(
              new TransformStream<Uint8Array, Uint8Array>({
                transform(chunk, controller) {
                  assistantText += decoder.decode(chunk, { stream: true });
                  controller.enqueue(chunk);
                },
                async flush() {
                  assistantText += decoder.decode();
                  const cleanText = assistantText
                    .split(STREAM_ERROR_PREFIX)[0]
                    .trim();
                  if (cleanText) {
                    try {
                      await appendMessage({
                        conversationId,
                        userId: user.id,
                        role: "assistant",
                        content: cleanText,
                      });
                    } catch (dbErr) {
                      console.error(
                        "[Chat] Failed to persist assistant message:",
                        dbErr
                      );
                    }
                  }
                },
              })
            );
          })()
        : stream;

    // 5. Return chunked streaming Response
    return new Response(outputStream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json<ChatErrorResponse>(
        {
          error: "Unauthorized",
          message: error.message,
          statusCode: 401,
        },
        { status: 401 }
      );
    }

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
