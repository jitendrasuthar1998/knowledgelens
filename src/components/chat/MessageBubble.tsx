"use client";

import React from "react";
import { ChatMessage } from "@/types/chat";
import { FileText } from "lucide-react";
import { parseCitations, ParsedCitation } from "@/lib/ai/rag";
import { MarkdownContent } from "./MarkdownContent";

interface MessageBubbleProps {
  message: ChatMessage;
  onCitationClick?: (citation: ParsedCitation) => void;
}

function stripCitationMarkers(text: string): string {
  return text.replace(/\[Source:\s*.+?,\s*Page\s*\d+\]/g, "").trim();
}

export const MessageBubble = React.memo(function MessageBubble({
  message,
  onCitationClick,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const citations = !isUser ? parseCitations(message.content) : [];

  const displayText =
    !isUser && citations.length > 0
      ? stripCitationMarkers(message.content)
      : message.content;

  const uniqueCitations = citations.filter(
    (c, i, arr) =>
      arr.findIndex(
        (x) => x.documentName === c.documentName && x.pageNumber === c.pageNumber
      ) === i
  );

  if (isUser) {
    return (
      <div className="flex justify-end w-full max-w-2xl mx-auto">
        <div className="bg-zinc-100 text-zinc-900 rounded-2xl rounded-br-sm px-4 py-2.5 text-[15px] leading-relaxed max-w-[82%] whitespace-pre-wrap break-words">
          {displayText}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 w-full max-w-2xl mx-auto items-start">
      <div className="flex items-start gap-3 w-full">
        <div
          className="flex-shrink-0 w-6 h-6 mt-0.5 rounded-md border border-zinc-200 bg-zinc-50 flex items-center justify-center text-[10px] font-semibold tracking-tight text-zinc-700"
          aria-hidden="true"
        >
          KL
        </div>

        <div className="flex-1 min-w-0 text-[15px] leading-relaxed text-zinc-800">
          <MarkdownContent content={displayText} />
        </div>
      </div>

      {uniqueCitations.length > 0 && (
        <div className="ml-9 flex flex-wrap gap-1.5">
          {uniqueCitations.map((citation, idx) => (
            <button
              key={idx}
              onClick={() => onCitationClick?.(citation)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-100 transition-colors text-left cursor-pointer"
            >
              <FileText className="w-3 h-3 text-zinc-500 flex-shrink-0" />
              <span className="text-xs font-medium text-zinc-700 max-w-[180px] truncate">
                {citation.documentName}
              </span>
              <span className="text-[11px] text-zinc-400 font-mono">
                p.{citation.pageNumber}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
