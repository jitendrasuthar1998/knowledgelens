"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { MarkdownContent } from "@/components/chat/MarkdownContent";
import { StreamingBubble } from "@/components/chat/StreamingBubble";
import type { PublicBotConfig } from "@/lib/db/bots";
import {
  Send,
  Square,
  RotateCcw,
  X,
  AlertCircle,
  Loader2,
  Sparkles,
} from "lucide-react";

interface WidgetMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

interface EmbedChatWidgetProps {
  botKey: string;
}

const MAX_STORED_MESSAGES = 20;

export function EmbedChatWidget({ botKey }: EmbedChatWidgetProps) {
  const [widget, setWidget] = useState<PublicBotConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);

  const [messages, setMessages] = useState<WidgetMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeStream, setActiveStream] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);

  const storageKey = `kl_widget_${botKey}`;
  const visitorStorageKey = `kl_visitor_${botKey}`;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const bufferRef = useRef("");
  const frameRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load public widget configuration
  useEffect(() => {
    let cancelled = false;
    async function fetchWidget() {
      try {
        const res = await fetch(`/api/widget/${encodeURIComponent(botKey)}`);
        const data = await res.json();
        if (!res.ok || !data.success || !data.widget) {
          throw new Error(data.message || "Widget not found.");
        }
        if (!cancelled) {
          try {
            const saved = localStorage.getItem(storageKey);
            if (saved) {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed)) {
                setMessages(parsed.slice(-MAX_STORED_MESSAGES));
              }
            }
          } catch {
            // Ignore storage parse errors
          }
          setWidget(data.widget);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setConfigError(
            err instanceof Error ? err.message : "Failed to load widget."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingConfig(false);
        }
      }
    }
    fetchWidget();
    return () => {
      cancelled = true;
    };
  }, [botKey, storageKey]);

  // Persist visitor conversation to localStorage
  useEffect(() => {
    try {
      if (messages.length > 0) {
        localStorage.setItem(
          storageKey,
          JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
        );
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, storageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: isStreaming ? "auto" : "smooth",
    });
  }, [messages, activeStream, isLoading, isStreaming]);

  const handleCloseWidget = useCallback(() => {
    if (typeof window !== "undefined" && window.parent !== window) {
      window.parent.postMessage({ type: "kl-widget-close" }, "*");
    }
  }, []);

  const handleClearChat = useCallback(() => {
    if (isLoading || isStreaming) return;
    setMessages([]);
    setChatError(null);
  }, [isLoading, isStreaming]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading || isStreaming || !widget?.isActive) return;

    setChatError(null);

    const userMsg: WidgetMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const nextMessages = [...messages, userMsg].slice(-MAX_STORED_MESSAGES);
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);
    setIsStreaming(false);
    bufferRef.current = "";
    setActiveStream("");

    const controller = new AbortController();
    abortRef.current = controller;
    const assistantId = crypto.randomUUID();

    try {
      let visitorId = localStorage.getItem(visitorStorageKey);
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem(visitorStorageKey, visitorId);
      }
      const searchParams = new URLSearchParams(window.location.search);
      const pageUrl =
        searchParams.get("originUrl") ||
        document.referrer ||
        window.location.href;

      const res = await fetch("/api/widget/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botKey,
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
          visitorId,
          pageUrl,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        let msg = "Unable to get a response right now.";
        try {
          const errJson = await res.json();
          msg = errJson.message || msg;
        } catch {
          msg = `Error ${res.status}: ${res.statusText}`;
        }
        throw new Error(msg);
      }

      if (!res.body) {
        throw new Error("Streaming response unavailable.");
      }

      setIsLoading(false);
      setIsStreaming(true);

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          bufferRef.current += decoder.decode(value, { stream: true });
          if (frameRef.current === null) {
            frameRef.current = requestAnimationFrame(() => {
              setActiveStream(bufferRef.current.split("__KL_ERROR__:")[0]);
              frameRef.current = null;
            });
          }
        }

        if (frameRef.current !== null) {
          cancelAnimationFrame(frameRef.current);
          frameRef.current = null;
        }

        const errorIdx = bufferRef.current.indexOf("__KL_ERROR__:");
        if (errorIdx !== -1) {
          const errMsg = bufferRef.current
            .slice(errorIdx + "__KL_ERROR__:".length)
            .trim();
          const partial = bufferRef.current.slice(0, errorIdx).trim();
          if (partial) {
            setMessages((prev) => [
              ...prev,
              {
                id: assistantId,
                role: "assistant",
                content: partial,
                createdAt: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
            ]);
          }
          throw new Error(errMsg || "The AI model is busy. Please try again.");
        }

        const finalReply = bufferRef.current.trim();
        if (finalReply) {
          setMessages((prev) => [
            ...prev,
            {
              id: assistantId,
              role: "assistant",
              content: finalReply,
              createdAt: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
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
        if (frameRef.current !== null) {
          cancelAnimationFrame(frameRef.current);
          frameRef.current = null;
        }
        const stopped = bufferRef.current
          ? `${bufferRef.current}\n\n*(Stopped)*`
          : "*(Stopped)*";
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: "assistant",
            content: stopped,
            createdAt: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
      } else {
        const raw =
          err instanceof Error ? err.message : "An unexpected error occurred.";
        const isNetDrop = /^(network error|failed to fetch|load failed)/i.test(
          raw.trim()
        );
        setChatError(
          isNetDrop
            ? "Connection interrupted. Please try sending your message again."
            : raw
        );
      }
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      setActiveStream("");
      bufferRef.current = "";
      abortRef.current = null;
    }
  };

  if (isLoadingConfig) {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-white text-zinc-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
        <p className="text-xs">Loading assistant...</p>
      </div>
    );
  }

  if (configError || !widget) {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-white px-6 text-center gap-3">
        <AlertCircle className="w-6 h-6 text-red-500" />
        <p className="text-sm font-medium text-zinc-800">
          {configError || "Widget unavailable."}
        </p>
      </div>
    );
  }

  const accent = widget.primaryColor || "#18181b";

  return (
    <div className="h-dvh flex flex-col bg-white text-zinc-900">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 bg-white flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white flex-shrink-0"
            style={{ backgroundColor: accent }}
          >
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-zinc-900 truncate">
              {widget.name}
            </h1>
            <p className="text-[11px] text-zinc-400">
              {widget.isActive ? "Online · Powered by KnowledgeLens" : "Paused"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              disabled={isLoading || isStreaming}
              title="Reset conversation"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleCloseWidget}
            title="Close chat"
            aria-label="Close chat"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-zinc-50/40">
        {/* Initial Welcome Bubble */}
        <div className="flex items-start gap-2.5 max-w-[92%]">
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center text-white text-[10px] font-semibold flex-shrink-0 mt-0.5"
            style={{ backgroundColor: accent }}
          >
            AI
          </div>
          <div className="rounded-2xl rounded-tl-sm bg-white border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-800 leading-relaxed shadow-2xs">
            {widget.welcomeMessage}
          </div>
        </div>

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {msg.role === "user" ? (
              <div
                className="max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2 text-sm text-white leading-relaxed"
                style={{ backgroundColor: accent }}
              >
                {msg.content}
              </div>
            ) : (
              <div className="flex items-start gap-2.5 max-w-[94%]">
                <div
                  className="w-6 h-6 rounded-md flex items-center justify-center text-white text-[10px] font-semibold flex-shrink-0 mt-0.5"
                  style={{ backgroundColor: accent }}
                >
                  AI
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-white border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-800 leading-relaxed shadow-2xs min-w-0">
                  <MarkdownContent content={msg.content} />
                </div>
              </div>
            )}
          </div>
        ))}

        {isStreaming && activeStream && (
          <div className="max-w-[94%]">
            <StreamingBubble content={activeStream} />
          </div>
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-zinc-400 pl-8">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Searching knowledge base...</span>
          </div>
        )}

        {!widget.isActive && (
          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-800">
            This assistant is currently paused by the site owner.
          </div>
        )}

        {chatError && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            <span className="flex-1">{chatError}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-zinc-200 bg-white flex items-center gap-2 flex-shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isLoading || isStreaming || !widget.isActive}
          maxLength={2000}
          placeholder={
            widget.isActive ? "Ask a question..." : "Widget is paused"
          }
          className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-zinc-400 focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400 disabled:opacity-60"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={handleStop}
            className="p-2 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer flex-shrink-0"
            title="Stop generating"
          >
            <Square className="w-4 h-4 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim() || isLoading || !widget.isActive}
            className="p-2 rounded-xl text-white disabled:opacity-40 cursor-pointer flex-shrink-0 transition-opacity"
            style={{ backgroundColor: accent }}
            title="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        )}
      </form>
    </div>
  );
}
