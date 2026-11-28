"use client";

import React from "react";
import { Bot } from "lucide-react";

interface StreamingBubbleProps {
  content: string;
}

/**
 * Isolated component for the active in-flight stream.
 * Renders raw streaming text at 60fps without running expensive
 * citation regex or markdown parsing on every frame.
 */
export const StreamingBubble = React.memo(function StreamingBubble({
  content,
}: StreamingBubbleProps) {
  return (
    <div className="flex flex-col gap-2 w-full max-w-3xl mr-auto items-start animate-fade-in">
      <div className="flex items-start gap-3 w-full">
        {/* Bot Avatar */}
        <div
          className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold bg-slate-800 text-cyan-400 border border-slate-700/80 shadow-md shadow-slate-900/50"
          aria-hidden="true"
        >
          <Bot className="w-4 h-4" />
        </div>

        {/* Streaming Bubble */}
        <div className="relative rounded-2xl px-4 py-3 text-sm leading-relaxed bg-slate-900/90 text-slate-200 border border-slate-800 rounded-tl-sm shadow-lg shadow-black/20">
          <div className="whitespace-pre-wrap break-words">
            {content}
            <span
              className="inline-block w-1.5 h-4 ml-1 bg-cyan-400 animate-pulse align-middle rounded-sm"
              aria-hidden="true"
            />
          </div>
          <div className="text-[10px] mt-1.5 font-medium text-cyan-400/70 font-mono">
            Streaming response...
          </div>
        </div>
      </div>
    </div>
  );
});

