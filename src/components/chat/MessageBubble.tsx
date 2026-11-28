"use client";

import React from "react";
import { ChatMessage } from "@/types/chat";
import { Sparkles, User, BookOpen, FileText } from "lucide-react";
import { parseCitations, ParsedCitation } from "@/lib/ai/rag";
import { MarkdownContent } from "./MarkdownContent";

interface MessageBubbleProps {
  message: ChatMessage;
  onCitationClick?: (citation: ParsedCitation) => void;
}

/**
 * Strips all [Source: ..., Page N] markers from the raw text
 * so the message bubble shows clean prose only.
 */
function stripCitationMarkers(text: string): string {
  return text
    .replace(/\[Source:\s*.+?,\s*Page\s*\d+\]/g, "")
    .trim();
}

  /**
   * Memoized historical message bubble.
   * Skips re-rendering completely during active streaming of subsequent messages.
   */
  export const MessageBubble = React.memo(function MessageBubble({
    message,
    onCitationClick,
  }: MessageBubbleProps) {
    const isUser = message.role === "user";

    // Parse citations only from finished assistant messages
    const citations = !isUser ? parseCitations(message.content) : [];

    // Clean text — remove raw citation markers so they don't appear inline
    const displayText =
      !isUser && citations.length > 0
        ? stripCitationMarkers(message.content)
        : message.content;

    // Deduplicate citations by documentName + pageNumber for the sources panel
    const uniqueCitations = citations.filter(
      (c, i, arr) =>
        arr.findIndex(
          (x) => x.documentName === c.documentName && x.pageNumber === c.pageNumber
        ) === i
    );

  return (
      <div
        className={`flex flex-col gap-2 w-full max-w-3xl mx-auto ${isUser ? "items-end" : "items-start"
          }`}
      >
        {/* Row: Avatar + Bubble */}
        <div
          className={`flex items-start gap-3 w-full ${isUser ? "flex-row-reverse" : ""
            }`}
        >
          {/* Avatar */}
          <div
            className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${isUser
                ? "bg-slate-200 text-slate-700"
                : "bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-xs"
              }`}
            aria-hidden="true"
          >
            {isUser ? (
              <User className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
          </div>

            {/* Message Bubble */}
            <div
              className={`relative text-[15px] leading-relaxed ${isUser
                  ? "bg-slate-100 text-slate-900 rounded-3xl rounded-tr-md px-4 py-2.5 max-w-[85%]"
                  : "bg-white text-slate-800 pt-1 max-w-[90%]"
                }`}
            >
              {isUser ? (
                <div className="whitespace-pre-wrap break-words">{displayText}</div>
              ) : (
                <MarkdownContent content={displayText} />
              )}

              {/* Timestamp */}
              <div
                className={`text-[10px] mt-1.5 font-medium text-slate-400 ${isUser ? "text-right" : "text-left"
                  }`}
              >
            {message.createdAt}
          </div>
        </div>
      </div>

          {/* Sources Panel — separate div below the bubble, only for assistant */}
          {uniqueCitations.length > 0 && (
            <div className="ml-11 w-full max-w-[calc(100%-2.75rem)]">
              {/* Header */}
              <div className="flex items-center gap-1.5 mb-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <BookOpen className="w-3 h-3 text-blue-600" />
                <span>Sources</span>
                <span className="px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-mono text-[10px] border border-blue-200">
                  {uniqueCitations.length}
                </span>
              </div>

      {/* Citation Cards */ }
      <div className="flex flex-wrap gap-2">
        {uniqueCitations.map((citation, idx) => (
          <button
            key={idx}
            onClick={() => onCitationClick?.(citation)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 transition-all group text-left cursor-pointer"
          >
            <div className="w-6 h-6 rounded-md bg-blue-50 border border-blue-200 flex items-center justify-center flex-shrink-0">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] font-medium text-slate-700 group-hover:text-blue-700 transition-colors max-w-[200px] truncate">
                {citation.documentName}
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                Page {citation.pageNumber}
              </span>
            </div>
          </button>
        ))}
      </div>
        </div >
      )}
    </div >
  );
});
