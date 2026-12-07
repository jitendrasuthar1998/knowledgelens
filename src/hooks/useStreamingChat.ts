"use client";

import { useState, useRef, useEffect } from "react";
import { ChatMessage } from "@/types/chat";

export const MAX_CONVERSATION_MESSAGES = 20;

interface UseStreamingChatOptions {
  activeDocumentId?: string | null;
  conversationId?: string | null;
  initialMessages?: ChatMessage[];
  isAuthenticated?: boolean;
  onEnsureConversation?: (firstUserPrompt: string) => Promise<string | null>;
  onClearConversation?: () => Promise<void> | void;
}

export function useStreamingChat({
  activeDocumentId = null,
  conversationId = null,
  initialMessages = [],
  isAuthenticated = false,
  onEnsureConversation,
  onClearConversation,
}: UseStreamingChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [activeStream, setActiveStream] = useState("");
  const [input, setInput] = useState("");
  console.log("input", input);

  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bufferRef = useRef("");
  const frameRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  const isConversationLimitReached =
    (!isLoading &&
      !isStreaming &&
      messages.length >= MAX_CONVERSATION_MESSAGES) ||
    (error?.toLowerCase().includes("conversation history limit") ?? false);

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const handleClearChat = async () => {
    if (isStreaming) {
      handleStopGeneration();
    }
    setMessages([]);
    setError(null);
    if (onClearConversation) {
      await onClearConversation();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = input.trim();
    if (
      !trimmedInput ||
      isLoading ||
      isStreaming ||
      isConversationLimitReached
    ) {
      return;
    }

    setError(null);

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmedInput,
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);
    setIsStreaming(false);
    bufferRef.current = "";
    setActiveStream("");

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const assistantMsgId = crypto.randomUUID();

    try {
      let resolvedConversationId = conversationId;
      if (!resolvedConversationId && isAuthenticated && onEnsureConversation) {
        resolvedConversationId = await onEnsureConversation(trimmedInput);
      }

      const payload = {
        messages: updatedMessages.map(({ role, content }) => ({
          role,
          content,
        })),
        ...(activeDocumentId ? { documentId: activeDocumentId } : {}),
        ...(resolvedConversationId
          ? { conversationId: resolvedConversationId }
          : {}),
      };

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorMessage = "Failed to generate AI response.";
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = `HTTP Error ${response.status}: ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error("Readable stream is not available on response.");
      }

      setIsLoading(false);
      setIsStreaming(true);

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          bufferRef.current += decoder.decode(value, { stream: true });

          if (frameRef.current === null) {
            frameRef.current = requestAnimationFrame(() => {
              setActiveStream(bufferRef.current);
              frameRef.current = null;
            });
          }
        }

        if (frameRef.current !== null) {
          cancelAnimationFrame(frameRef.current);
          frameRef.current = null;
        }

        const finalReply = bufferRef.current;
        if (finalReply.trim()) {
          setMessages((prev) => [
            ...prev,
            {
              id: assistantMsgId,
              role: "assistant",
              content: finalReply,
              createdAt: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            },
          ]);
        }
      } finally {
        reader.releaseLock();
        setActiveStream("");
        bufferRef.current = "";
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        if (frameRef.current !== null) {
          cancelAnimationFrame(frameRef.current);
          frameRef.current = null;
        }

        const stoppedReply = bufferRef.current
          ? bufferRef.current + "\n\n*(Generation stopped by user)*"
          : "*(Generation stopped by user)*";

        setMessages((prev) => [
          ...prev,
          {
            id: assistantMsgId,
            role: "assistant",
            content: stoppedReply,
            createdAt: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
        setActiveStream("");
        bufferRef.current = "";
      } else {
        setError(
          err instanceof Error ? err.message : "An unexpected error occurred."
        );
      }
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      setActiveStream("");
      bufferRef.current = "";
      abortControllerRef.current = null;
    }
  };

  return {
    messages,
    activeStream,
    input,
    setInput,
    isLoading,
    isStreaming,
    error,
    setError,
    isConversationLimitReached,
    handleSubmit,
    handleStopGeneration,
    handleClearChat,
  };
}

