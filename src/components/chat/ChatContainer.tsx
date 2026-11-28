"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ChatMessage } from "@/types/chat";
import { DocumentMetadata, DocumentChunk } from "@/types/document";
import { ParsedCitation } from "@/lib/ai/rag";
import { MessageList } from "./MessageList";
import { StreamingBubble } from "./StreamingBubble";
import { SourceInspector } from "./SourceInspector";
import { ChatInput } from "./ChatInput";
import { Sparkles, AlertCircle, Trash2, Bot, Info, FileText, Upload } from "lucide-react";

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading || isStreaming) return;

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
        <div className="flex flex-col h-[calc(100vh-3.5rem)] max-w-5xl mx-auto w-full bg-white">
          {/* Sub-header bar */}
          <header className="flex items-center justify-between px-4 sm:px-6 py-2.5 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                    <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      KnowledgeLens Chat
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                          Grounded RAG
                        </span>
                    </h2>
                      <p className="text-xs text-slate-500 hidden sm:block">
                        Grounded answers with verifiable citations — click any source card to inspect
                      </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                  {activeDocument ? (
                    <button
                      onClick={onOpenDocumentDrawer}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100/70 transition-colors cursor-pointer"
                      title="View extracted chunks & document metadata"
                    >
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                      <span className="max-w-[140px] truncate">{activeDocument.name}</span>
                        <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded-full font-mono">
                          {activeDocument.chunkCount} chunks
                        </span>
                    </button>
                  ) : (
                    <button
                      onClick={onOpenDocumentDrawer}
                      className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                      title="Upload PDF document to extract & inspect chunks"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>Attach PDF</span>
                    </button>
                  )}

                  {messages.length > 0 && (
                    <button
                      onClick={handleClearChat}
                      disabled={isLoading || isStreaming}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
                      title="Clear current conversation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Chat</span>
                    </button>
                  )}
                </div>
              </header>

              {/* Message Feed Area */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6">
                  {/* Empty State */}
                  {messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto text-center space-y-6 py-10">
                          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                            <Sparkles className="w-7 h-7" />
                          </div>

                          <div className="space-y-2">
                              <h3 className="text-2xl font-semibold tracking-tight text-slate-900">
                                How can I help you today?
                              </h3>
                                <p className="text-sm text-slate-500 leading-relaxed max-w-md mx-auto">
                                  Ask a general question or attach a PDF document for grounded answers with page-level citations.
                                </p>
                              </div>

                              {/* Suggested Prompt Chips */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
                                  {SUGGESTED_PROMPTS.map((prompt, idx) => (
                                    <button
                                      key={idx}
                                      onClick={() => handlePromptClick(prompt)}
                                      className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-xs text-slate-700 transition-all text-left flex flex-col justify-between group shadow-2xs cursor-pointer"
                                    >
                                        <span className="leading-relaxed">{prompt}</span>
                                        <span className="text-[11px] text-blue-600 mt-2 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                                          Use prompt →
                                        </span>
                                    </button>
                                  ))}
                                </div>

                                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-left text-xs text-slate-600 w-full">
                                    <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                                    <span>
                                      <strong>Tip:</strong> Upload or switch PDFs from the top bar to ask questions grounded in your documents.
                                    </span>
                                  </div>
                                </div>
      )}

                                {/* Rendered Historical Messages (Memoized — 0 re-renders during active streaming) */}
                                <MessageList
                                  messages={messages}
                                  onCitationClick={handleCitationClick}
                                />

                                {/* Active In-Flight Stream Bubble (Isolated 60fps rAF rendering) */}
                                {isStreaming && activeStream && (
                                  <StreamingBubble content={activeStream} />
                                )}

                                {/* Loading Indicator (before first token arrives) */}
                                {isLoading && (
                                      <div className="flex items-center gap-3 text-xs text-slate-500 py-2 max-w-3xl mx-auto w-full">
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center animate-pulse">
                                          <Bot className="w-4 h-4" />
                                        </div>
                                          <div className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600">
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" />
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]" />
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]" />
                                            <span className="ml-2 font-mono text-[11px]">Thinking...</span>
                                          </div>
                                        </div>
      )}

                                        <div ref={messagesEndRef} />
                                      </div>

                                      {/* Error Banner */}
                                      {error && (
                                            <div className="px-4 sm:px-6 py-2">
                                              <div className="max-w-3xl mx-auto flex items-start gap-3 p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-xs">
                                                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                                                <div className="flex-1 space-y-1">
                                                  <p className="font-semibold text-rose-900">Request Error</p>
                                                  <p className="leading-relaxed">{error}</p>
                                                  {error.includes("GEMINI_API_KEY") && (
              <p className="text-slate-600 text-[11px] mt-1 pt-1 border-t border-rose-200">
                💡 <strong>Fix:</strong> Create a <code className="bg-white px-1 py-0.5 rounded border border-rose-200 text-rose-700">.env.local</code> file in the project root and add <code className="bg-white px-1 py-0.5 rounded border border-rose-200 text-rose-700">GEMINI_API_KEY=your_key_here</code>, then restart the dev server.
              </p>
            )}
          </div>
          <button
            onClick={() => setError(null)}
            className="text-rose-600 hover:text-rose-800 text-xs px-2 py-0.5 rounded hover:bg-rose-100"
          >
            Dismiss
          </button>
        </div>
                                              </div>
    )}

                                              {/* Input Form Bar */}
                                                <div className="px-4 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-white via-white to-white/80">
                                                  <ChatInput
                                                    input={input}
                                                    setInput={setInput}
                                                    onSubmit={handleSubmit}
                                                    onStop={handleStopGeneration}
                                                    isLoading={isLoading}
                                                    isStreaming={isStreaming}
                                                  />
                                                </div>

                                                {/* Source Inspector Modal — opens when a citation badge is clicked */}
                                                <SourceInspector
                                                  citation={activeCitation}
                                                  chunks={chunks}
                                                  onClose={() => setActiveCitation(null)}
                                                />
                                              </div>
                                              );
}
