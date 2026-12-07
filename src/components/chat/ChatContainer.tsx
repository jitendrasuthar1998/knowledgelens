"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ChatMessage } from "@/types/chat";
import { DocumentMetadata, DocumentChunk } from "@/types/document";
import { ParsedCitation } from "@/lib/ai/rag";
import {
  useStreamingChat,
  MAX_CONVERSATION_MESSAGES,
} from "@/hooks/useStreamingChat";
import { MessageList } from "./MessageList";
import { StreamingBubble } from "./StreamingBubble";
import { SourceInspector } from "./SourceInspector";
import { ChatInput } from "./ChatInput";
import { AssistantReplySkeleton } from "@/components/ui/Skeletons";
import { AlertCircle, Trash2, FileText, Paperclip, Plus } from "lucide-react";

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
  const [activeCitation, setActiveCitation] = useState<ParsedCitation | null>(
    null
  );
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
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
  } = useStreamingChat({
    activeDocumentId: activeDocument?.id ?? null,
    conversationId,
    initialMessages,
    isAuthenticated,
    onEnsureConversation,
    onClearConversation,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: isStreaming ? "auto" : "smooth",
    });
  }, [messages, activeStream, isLoading, isStreaming]);

  const handleCitationClick = useCallback((citation: ParsedCitation) => {
    setActiveCitation(citation);
  }, []);

  return (
    <div className="flex flex-col h-[calc(100dvh-3rem)] w-full bg-white">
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
                  onClick={() => setInput(prompt)}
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

        {isLoading && <AssistantReplySkeleton />}

        {isConversationLimitReached && (
          <div className="w-full max-w-2xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-600">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-zinc-500 flex-shrink-0 mt-0.5" />
                <span>
                  You&apos;ve reached the maximum length for this conversation (
                  {MAX_CONVERSATION_MESSAGES} messages). Start a new chat to
                  continue.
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
