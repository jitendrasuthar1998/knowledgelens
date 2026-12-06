"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import { ArrowUp, Loader2, Square, Maximize2, Minimize2 } from "lucide-react";

const COMPACT_MAX_HEIGHT = 160; // ~6-7 lines before scrolling
const EXPANDED_HEIGHT = 320; // Fixed taller height in expanded view

interface ChatInputProps {
  input: string;
  setInput: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onStop?: () => void;
  isLoading: boolean;
  isStreaming?: boolean;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export function ChatInput({
  input,
  setInput,
  onSubmit,
  onStop,
  isLoading,
  isStreaming = false,
  disabled = false,
  placeholder = "Ask a question...",
  maxLength = 4000,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const syncTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;

    if (isExpanded) {
      el.style.height = `${EXPANDED_HEIGHT}px`;
      el.style.overflowY = "auto";
      return;
    }

    // Reset to auto so shrinking works when lines are deleted or input is cleared
    el.style.height = "auto";
    const scrollHeight = el.scrollHeight;
    const nextHeight = Math.min(scrollHeight, COMPACT_MAX_HEIGHT);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = scrollHeight > COMPACT_MAX_HEIGHT ? "auto" : "hidden";
    setCanExpand(scrollHeight > COMPACT_MAX_HEIGHT * 0.75);
  }, [isExpanded]);

  useEffect(() => {
    syncTextareaHeight();
  }, [input, syncTextareaHeight]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading && !disabled) {
        setIsExpanded(false);
        onSubmit(e);
      }
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    setIsExpanded(false);
    onSubmit(e);
  };

  const isOverLimit = input.length > maxLength;
  const showCounter = input.length > maxLength - 500;
  const canSubmit =
    input.trim().length > 0 && !isLoading && !disabled && !isOverLimit;

  return (
    <form
      onSubmit={handleFormSubmit}
      className="relative w-full max-w-2xl mx-auto"
    >
      <div
        className={`relative flex flex-col gap-1.5 rounded-2xl border px-3.5 py-2.5 shadow-xs transition-colors ${
          disabled
            ? "border-zinc-200 bg-zinc-50"
            : "border-zinc-300/90 bg-white focus-within:border-zinc-500"
        }`}
      >
        <div className="flex items-start gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={1}
            disabled={isLoading || disabled}
            maxLength={maxLength + 50}
            className="flex-1 resize-none bg-transparent py-1 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed leading-relaxed min-h-[28px]"
            aria-label="Message input"
          />

          {(canExpand || isExpanded) && !disabled && (
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="flex-shrink-0 p-1.5 mt-0.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              title={isExpanded ? "Collapse input" : "Expand input"}
              aria-label={isExpanded ? "Collapse input" : "Expand input"}
            >
              {isExpanded ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          {showCounter && (
            <span
              className={`text-[11px] font-mono mr-auto ${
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
      </div>
    </form>
  );
}
