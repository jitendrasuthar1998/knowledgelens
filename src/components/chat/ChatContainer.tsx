"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ChatMessage } from "@/types/chat";
import { DocumentMetadata, DocumentChunk } from "@/types/document";
import { ParsedCitation } from "@/lib/ai/rag";
import { MessageList } from "./MessageList";
import { StreamingBubble } from "./StreamingBubble";
import { SourceInspector } from "./SourceInspector";
import { ChatInput } from "./ChatInput";
import { AlertCircle, Trash2, FileText, Paperclip, Plus } from "lucide-react";

const MAX_CONVERSATION_MESSAGES = 20;

const SUGGESTED_PROMPTS = [
  "Explain how RAG (Retrieval-Augmented Generation) works in simple terms.",
  "What is the difference between a Vector Embedding and Keyword Search?",
  "Why do Large Language Models hallucinate, and how do we prevent it?",
  "What are tokens and context windows in LLMs?",
];

interface ChatContainerProps {
  activeDocument?: DocumentMetadata | null;
  chunks?: DocumentChunk[];
  onOpenDocumentDrawer?: () => void;
  conversationId?: string | null;
  initialMessages?: ChatMessage[];
  onEnsureConversation?: (firstUserPrompt: string) => Promise<string | null>;
  onClearConversation?: () => Promise<void> | void;
  onNewChat?: () => void;
  isAuthenticated?: boolean;
}

export function ChatContainer({
  activeDocument,
  chunks = [],
  onOpenDocumentDrawer,
  conversationId = null,
  initialMessages = [],
  onEnsureConversation,
  onClearConversation,
  onNewChat,
  isAuthenticated = false,
}: ChatContainerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [activeStream, setActiveStream] = useState("");
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<ParsedCitation | null>(null);

  // Buffer ref collects network chunks without triggering re-renders
  const bufferRef = useRef("");
  // Frame ref batches state updates to browser animation frames (~16ms / 60fps)
  const frameRef = useRef<number | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the bottom of the conversation
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
  }, [messages, activeStream, isLoading, isStreaming]);

  // Clean up any pending animation frame when component unmounts
  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  // Stable callback reference preserves memoization of MessageList & MessageBubble
  const handleCitationClick = useCallback((citation: ParsedCitation) => {
    setActiveCitation(citation);
  }, []);

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const isConversationLimitReached =
    (!isLoading && !isStreaming && messages.length >= MAX_CONVERSATION_MESSAGES) ||
    (error?.toLowerCase().includes("conversation history limit") ?? false);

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
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    // Optimistically append user message (1 re-render)
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);
    setIsStreaming(false);
    bufferRef.current = "";
    setActiveStream("");

    // Initialize AbortController for cancelability
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Unique ID for the incoming assistant response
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
        // Pass document ID when a document is loaded for RAG retrieval
        ...(activeDocument?.id ? { documentId: activeDocument.id } : {}),
        // Pass conversation ID so server persists both user & assistant messages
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

          const chunkText = decoder.decode(value, { stream: true });

          // 1. Accumulate incoming tokens in mutable ref (0 re-renders)
          bufferRef.current += chunkText;

          // 2. Batch UI updates to browser's animation frame (~60fps)
          if (frameRef.current === null) {
            frameRef.current = requestAnimationFrame(() => {
              setActiveStream(bufferRef.current);
              frameRef.current = null;
            });
          }
        }

        // Cancel any pending animation frame before final commit
        if (frameRef.current !== null) {
          cancelAnimationFrame(frameRef.current);
          frameRef.current = null;
        }

        // 3. Commit completed response to main history ONCE
        const finalReply = bufferRef.current;
        if (finalReply.trim()) {
          setMessages((prev) => [
            ...prev,
            {
              id: assistantMsgId,
              role: "assistant",
              content: finalReply,
              createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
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
        // User intentionally clicked "Stop Generating"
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
            createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
        setActiveStream("");
        bufferRef.current = "";
      } else {
        const errorMsg = err instanceof Error ? err.message : "An unexpected error occurred.";
        setError(errorMsg);
      }
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      setActiveStream("");
      bufferRef.current = "";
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

  const handlePromptClick = (prompt: string) => {
    setInput(prompt);
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-3rem)] w-full bg-white">
      {/* Subtle context strip only when a document is active or messages exist */}
      {(activeDocument || messages.length > 0) && (
        <div className="flex items-center justify-between px-4 sm:px-6 py-2 border-b border-zinc-100 max-w-3xl mx-auto w-full">
          {activeDocument ? (
            <button
              onClick={onOpenDocumentDrawer}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
              title="Inspect document"
            >
              <FileText className="w-3.5 h-3.5 text-zinc-400" />
              <span className="max-w-[200px] truncate font-medium">
                {activeDocument.name}
              </span>
              <span className="text-zinc-400">· {activeDocument.pageCount}p</span>
            </button>
          ) : (
            <button
              onClick={onOpenDocumentDrawer}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>Attach PDF</span>
            </button>
          )}

          {messages.length > 0 && (
            <button
              onClick={handleClearChat}
              disabled={isLoading || isStreaming}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-600 transition-colors disabled:opacity-50 cursor-pointer"
              title="Clear conversation"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>
      )}

      {/* Message Feed Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto text-center space-y-6 py-10">
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
                {activeDocument
                  ? `Ask about ${activeDocument.name}`
                  : "What would you like to know?"}
              </h1>
              <p className="text-sm text-zinc-500">
                {activeDocument
                  ? "Answers are grounded in this document with page citations."
                  : "Start a conversation or attach a PDF from the top bar."}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
              {SUGGESTED_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handlePromptClick(prompt)}
                  className="p-3.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 hover:border-zinc-300 text-xs text-zinc-700 leading-relaxed transition-colors text-left cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        <MessageList
          messages={messages}
          onCitationClick={handleCitationClick}
        />

        {isStreaming && activeStream && (
          <StreamingBubble content={activeStream} />
        )}

        {isLoading && (
          <div className="flex items-start gap-3 w-full max-w-2xl mx-auto">
            <div
              className="flex-shrink-0 w-6 h-6 mt-0.5 rounded-md border border-zinc-200 bg-zinc-50 flex items-center justify-center text-[10px] font-semibold tracking-tight text-zinc-700"
              aria-hidden="true"
            >
              KL
            </div>
            <div className="flex items-center gap-1 py-2">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:0.3s]" />
            </div>
          </div>
        )}

        {isConversationLimitReached && (
          <div className="w-full max-w-2xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-600">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-zinc-500 flex-shrink-0 mt-0.5" />
                <span>
                  You&apos;ve reached the maximum length for this conversation (
                  {MAX_CONVERSATION_MESSAGES} messages). Start a new chat to continue.
                </span>
              </div>
              {onNewChat && (
                <button
                  type="button"
                  onClick={onNewChat}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium flex-shrink-0 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New chat</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Error Banner */}
      {error && !isConversationLimitReached && (
        <div className="px-4 sm:px-6 pb-2">
          <div className="max-w-2xl mx-auto flex items-start gap-2.5 p-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="flex-1 leading-relaxed">{error}</p>
            <button
              onClick={() => setError(null)}
              className="text-red-600 hover:text-red-800 font-medium cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Input Bar */}
      <div className="px-4 sm:px-6 pb-4 pt-2 bg-white">
        <ChatInput
          input={input}
          setInput={setInput}
          onSubmit={handleSubmit}
          onStop={handleStopGeneration}
          isLoading={isLoading}
          isStreaming={isStreaming}
          disabled={isConversationLimitReached}
          placeholder={
            isConversationLimitReached
              ? "Conversation limit reached — start a new chat"
              : "Ask a question..."
          }
        />
      </div>

      <SourceInspector
        citation={activeCitation}
        chunks={chunks}
        onClose={() => setActiveCitation(null)}
      />
    </div>
  );
}
