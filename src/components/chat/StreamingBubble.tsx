"use client";

import React from "react";
import { Sparkles } from "lucide-react";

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
      <div className="flex flex-col gap-2 w-full max-w-3xl mx-auto items-start animate-fade-in">
        <div className="flex items-start gap-3 w-full">
          {/* Assistant Avatar */}
          <div
            className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-xs"
            aria-hidden="true"
          >
            <Sparkles className="w-4 h-4" />
          </div>

            {/* Streaming Content */}
            <div className="relative text-[15px] leading-relaxed text-slate-800 pt-1 max-w-[90%]">
              <div className="whitespace-pre-wrap break-words">
                {content}
                <span
                  className="inline-block w-1.5 h-4 ml-1 bg-blue-600 animate-pulse align-middle rounded-sm"
                  aria-hidden="true"
                />
              </div>
                <div className="text-[10px] mt-1.5 font-medium text-blue-600/80 font-mono">
                  Generating response...
                </div>
              </div>
            </div>
          </div>
          );
});
