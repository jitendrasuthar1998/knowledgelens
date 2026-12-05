"use client";

import React from "react";
import { MarkdownContent } from "./MarkdownContent";

interface StreamingBubbleProps {
  content: string;
}

export const StreamingBubble = React.memo(function StreamingBubble({
  content,
}: StreamingBubbleProps) {
  return (
    <div className="flex flex-col w-full max-w-2xl mx-auto items-start">
      <div className="flex items-start gap-3 w-full">
        <div
          className="flex-shrink-0 w-6 h-6 mt-0.5 rounded-md border border-zinc-200 bg-zinc-50 flex items-center justify-center text-[10px] font-semibold tracking-tight text-zinc-700"
          aria-hidden="true"
        >
          KL
        </div>

        <div className="flex-1 min-w-0 text-[15px] leading-relaxed text-zinc-800">
          <MarkdownContent content={content} />
          <span
            className="inline-block w-1.5 h-4 mt-1 bg-zinc-900 animate-pulse rounded-xs"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
});
