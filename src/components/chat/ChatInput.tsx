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

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading) {
        onSubmit(e);
      }
    }
  };

  const isOverLimit = input.length > maxLength;
  const showCounter = input.length > maxLength - 500;
  const canSubmit = input.trim().length > 0 && !isLoading && !isOverLimit;

  return (
    <form onSubmit={onSubmit} className="relative w-full max-w-2xl mx-auto">
      <div className="relative flex items-end gap-2 rounded-2xl border border-zinc-300/90 bg-white px-3.5 py-2.5 shadow-xs transition-colors focus-within:border-zinc-500">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question..."
          rows={1}
          disabled={isLoading}
          maxLength={maxLength + 50}
          className="flex-1 resize-none bg-transparent py-1 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed max-h-40 min-h-[28px]"
          aria-label="Message input"
        />

        {showCounter && (
          <span
            className={`text-[11px] font-mono pb-1.5 ${
              isOverLimit ? "text-red-600 font-medium" : "text-zinc-400"
            }`}
          >
            {input.length}/{maxLength}
          </span>
        )}

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            className="flex-shrink-0 w-8 h-8 rounded-xl bg-zinc-900 hover:bg-zinc-700 text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Stop generating"
          >
            <Square className="w-3 h-3 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="Send message"
            className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
              canSubmit
                ? "bg-zinc-900 hover:bg-zinc-700 text-white cursor-pointer"
                : "bg-zinc-100 text-zinc-400 cursor-not-allowed"
            }`}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowUp className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    </form>
  );
}
