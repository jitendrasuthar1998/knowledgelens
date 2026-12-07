import { NextRequest, NextResponse } from "next/server";
import { chatRequestSchema } from "@/lib/validation/chat";
import {
  streamGeminiChat,
  normalizeSearchQueryToEnglish,
} from "@/lib/ai/gemini";
import { generateEmbedding } from "@/lib/ai/embeddings";
import { searchSimilarChunks } from "@/lib/db/documents";
import { appendMessage } from "@/lib/db/conversations";
import { requireAuth, UnauthorizedError } from "@/lib/auth/session";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import {
  buildRagSystemInstruction,
  buildAbstentionInstruction,
  DEFAULT_CHAT_INSTRUCTION,
  RAG_SIMILARITY_THRESHOLD,
} from "@/lib/ai/rag";
import { ChatErrorResponse } from "@/types/chat";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();

    const rateLimit = checkRateLimit(`chat:${user.id}`, 20, 60_000);
    if (!rateLimit.allowed) {
      return rateLimitResponse(
        rateLimit.retryAfterSeconds,
        `Rate limit exceeded. Please wait ${rateLimit.retryAfterSeconds}s before sending more messages.`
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
      conversationId && process.env.DATABASE_URL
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
      if (!documentId || !process.env.DATABASE_URL) {
        return DEFAULT_CHAT_INSTRUCTION;
      }

      try {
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
      } catch (ragErr) {
        console.error(
          "[RAG] RAG retrieval error (falling back to default):",
          ragErr
        );
        return DEFAULT_CHAT_INSTRUCTION;
      }
    };

    const [, systemInstruction] = await Promise.all([
      saveUserMessagePromise,
      resolveRagInstructionPromise(),
    ]);

    // 4. Stream grounded response from Gemini
    const stream = await streamGeminiChat(messages, req.signal, systemInstruction);

    // Persist assistant response after stream completes when conversationId is provided
    const outputStream =
      conversationId && process.env.DATABASE_URL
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
                  if (assistantText.trim()) {
                    try {
                      await appendMessage({
                        conversationId,
                        userId: user.id,
                        role: "assistant",
                        content: assistantText,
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

    const err = error as Error;
    const message = err.message || "Internal server error occurred.";

    const isConfigError = message.includes("GEMINI_API_KEY is not configured");
    const statusCode = isConfigError ? 503 : 500;

    return NextResponse.json<ChatErrorResponse>(
      {
        error: isConfigError ? "Service Unavailable" : "Internal Server Error",
        message,
        statusCode,
      },
      { status: statusCode }
    );
  }
}
