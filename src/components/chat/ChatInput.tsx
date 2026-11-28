"use client";

import React, { useRef, useEffect } from "react";
import { ArrowUp, Loader2, Square } from "lucide-react";

interface ChatInputProps {
  input: string;
  setInput: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onStop?: () => void;
  isLoading: boolean;
  isStreaming?: boolean;
  maxLength?: number;
}

export function ChatInput({
  input,
  setInput,
  onSubmit,
  onStop,
  isLoading,
  isStreaming = false,
  maxLength = 4000,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-focus on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter without Shift
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading) {
        onSubmit(e);
      }
    }
  };

  const isOverLimit = input.length > maxLength;
  const canSubmit = input.trim().length > 0 && !isLoading && !isOverLimit;

  return (
    <form onSubmit={onSubmit} className="relative w-full max-w-3xl mx-auto">
      <div className="relative flex flex-col rounded-3xl border border-slate-200 bg-slate-50/90 shadow-sm transition-all focus-within:bg-white focus-within:border-slate-300 focus-within:shadow-md">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question about your documents or AI..."
          rows={2}
          disabled={isLoading}
          maxLength={maxLength + 50}
          className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
          aria-label="User prompt input"
        />

        <div className="flex items-center justify-between px-3 py-2 rounded-b-3xl">
          <div className="text-[11px] text-slate-400 font-mono">
            <span className={isOverLimit ? "text-rose-600 font-semibold" : ""}>
              {input.length}
            </span>{" "}
            / {maxLength} chars
            <span className="hidden sm:inline text-slate-500 ml-2">
              (Press Enter to send, Shift+Enter for new line)
            </span>
          </div>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating response"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition-all cursor-pointer active:scale-95"
            >
              <Square className="w-3 h-3 fill-current text-rose-500" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSubmit}
              aria-label="Send message"
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 ${canSubmit
                ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/30 cursor-pointer active:scale-95"
                : "bg-slate-800 text-slate-500 cursor-not-allowed"
                }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <span>Send</span>
                  <ArrowUp className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </form >
  );
}
