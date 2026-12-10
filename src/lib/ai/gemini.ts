import { GoogleGenAI } from "@google/genai";
import type { ChatMessage, ChatResponseBody } from "@/types/chat";

export const DEFAULT_SYSTEM_INSTRUCTION = `You are KnowledgeLens, an AI Document Intelligence Assistant.
  Your goal is to assist users with clarity, precision, and accuracy.
Keep responses concise, well - structured, and factual.
If you are unsure of an answer, state that clearly rather than inventing facts.`;

export const STREAM_ERROR_PREFIX = "__KL_ERROR__:";

export function formatGeminiError(error: unknown): {
  message: string;
  statusCode: number;
} {
  const err = error as { status?: number; message?: string };
  const raw = err?.message || "";

  if (
    err?.status === 503 ||
    raw.includes("UNAVAILABLE") ||
    raw.toLowerCase().includes("high demand")
  ) {
    return {
      statusCode: 503,
      message:
        "The AI model is currently experiencing high demand. Please wait a few seconds and try again.",
    };
  }

  if (
    err?.status === 429 ||
    raw.includes("RESOURCE_EXHAUSTED") ||
    raw.toLowerCase().includes("quota") ||
    raw.toLowerCase().includes("rate limit")
  ) {
    return {
      statusCode: 429,
      message:
        "AI rate limit reached. Please wait a moment before sending another message.",
    };
  }

  if (err?.status === 400 || raw.includes("API key not valid")) {
    return {
      statusCode: 503,
      message: "Invalid Gemini API key configuration.",
    };
  }

  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return {
      statusCode: 503,
      message: raw,
    };
  }

  return {
    statusCode: 500,
    message:
      "The AI service encountered a temporary error. Please try again.",
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === "" || apiKey === "your_gemini_api_key_here") {
    throw new Error(
      "GEMINI_API_KEY is not configured in environment variables. Please add a valid GEMINI_API_KEY to your .env.local file."
    );
  }

  return new GoogleGenAI({ apiKey });
}

const queryTranslationCache = new Map<string, string>();
const MAX_TRANSLATION_CACHE = 200;

const HINGLISH_HINT_REGEX =
  /\b(kya|hai|hain|kaise|kese|kitna|kitne|kyu|kyunki|batao|btao|karo|kro|krna|karna|mujhe|mjhe|isme|usme|uska|iska|nahi|nhi|chahiye|konsa|kaunsa|kaha|kahan|kab|kaun|aur|bhi|sirf|wala|wali|wale|ke|ki|ka|ko|se|me|mein|pe|par|pr|ho|hoga|tha|thi|the|ya|to|ye|yeh|wo|vo)\b/i;

function needsQueryTranslation(query: string): boolean {
  // Non-ASCII scripts (Hindi/Devanagari, etc.) or common Hinglish words
  return /[^\x00-\x7F]/.test(query) || HINGLISH_HINT_REGEX.test(query);
}

/**
 * Translates/normalizes a non-English or Hinglish user query into clear English
 * for high-accuracy vector retrieval against English PDF chunks.
 * Skips the LLM call immediately for standard English queries.
 */
export async function normalizeSearchQueryToEnglish(
  query: string
): Promise<string> {
  const trimmed = query.trim();
  if (!trimmed) return trimmed;

  if (!needsQueryTranslation(trimmed)) {
    return trimmed;
  }

  const cached = queryTranslationCache.get(trimmed);
  if (cached) return cached;

  try {
    const ai = getGeminiClient();
    const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Convert the following user question (which may be in Hindi, Hinglish, or another language) into a concise English search query for semantic document retrieval. Output ONLY the English search query with no quotes or explanation.\n\nQuestion: ${trimmed}`,
            },
          ],
        },
      ],
      config: {
        temperature: 0,
        maxOutputTokens: 100,
        ...(modelName.includes("2.5")
          ? { thinkingConfig: { thinkingBudget: 0 } }
          : {}),
      },
    });

    const translated = response.text?.trim();
    if (!translated) return trimmed;

    if (queryTranslationCache.size >= MAX_TRANSLATION_CACHE) {
      const oldestKey = queryTranslationCache.keys().next().value;
      if (oldestKey !== undefined) {
        queryTranslationCache.delete(oldestKey);
      }
    }
    queryTranslationCache.set(trimmed, translated);
    return translated;
  } catch {
    return trimmed;
  }
}

/**
 * Executes a non-streaming chat completion request against Google Gemini.
 * Converts application messages into Gemini's contents schema.
 */
export async function generateGeminiChat(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  systemInstruction?: string
): Promise<ChatResponseBody> {
  const ai = getGeminiClient();
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  // Map application roles ("user" | "assistant") to Gemini roles ("user" | "model")
  const contents = messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents,
      config: {
        systemInstruction: systemInstruction || DEFAULT_SYSTEM_INSTRUCTION,
        temperature: 0.2, // Low temperature for deterministic, factual responses
      },
    });

    console.log("response", response);

    const replyText = response.text || "No response generated by model.";

    return {
      role: "assistant",
      content: replyText,
      model: modelName,
    };
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };

    // Check for common error types
    if (err.status === 429 || (err.message && err.message.includes("RESOURCE_EXHAUSTED"))) {
      throw new Error("Gemini API rate limit exceeded. Please wait a moment before trying again.");
    }

    if (err.status === 400 || (err.message && err.message.includes("API key not valid"))) {
      throw new Error("Invalid Gemini API Key provided. Please verify your key in .env.local.");
    }

    throw new Error(
      err.message || "An unexpected error occurred while communicating with Gemini."
    );
  }
}

/**
 * Executes a streaming chat completion request against Google Gemini.
 * Returns a standard Web ReadableStream that emits UTF-8 text chunks as they arrive from the model.
 * Accepts an optional systemInstruction to override the default (used for RAG context injection).
 */
export async function streamGeminiChat(
  messages: Array<Pick<ChatMessage, "role" | "content">>,
  signal?: AbortSignal,
  systemInstruction?: string
): Promise<ReadableStream<Uint8Array>> {
  const ai = getGeminiClient();
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const contents = messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

  let responseStream;
  try {
    responseStream = await ai.models.generateContentStream({
      model: modelName,
      contents,
      config: {
        systemInstruction: systemInstruction || DEFAULT_SYSTEM_INSTRUCTION,
        temperature: 0.2,
        ...(modelName.includes("2.5")
          ? { thinkingConfig: { thinkingBudget: 0 } }
          : {}),
      },
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    const wrapped = new Error(formatted.message) as Error & {
      statusCode?: number;
    };
    wrapped.statusCode = formatted.statusCode;
    throw wrapped;
  }

  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of responseStream) {
          // If the client aborted the connection, break out early
          if (signal?.aborted) {
            controller.close();
            return;
          }

          const text = chunk.text;
          if (text) {
            controller.enqueue(encoder.encode(text));
          }
        }
        controller.close();
      } catch (err) {
        const formatted = formatGeminiError(err);
        console.error("[Gemini Stream Error]:", err);
        controller.enqueue(
          encoder.encode(`\n${STREAM_ERROR_PREFIX}${formatted.message}`)
        );
        controller.close();
      }
    },
    cancel() {
      // Called when consumer closes the stream early
    },
  });
}
