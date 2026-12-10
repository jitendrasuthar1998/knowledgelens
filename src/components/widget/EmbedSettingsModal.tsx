"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import type { BotConfig } from "@/lib/db/bots";
import {
  X,
  Copy,
  Check,
  Code2,
  Loader2,
  Sparkles,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface EmbedSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDemoMode?: boolean;
}

const COLOR_PRESETS = ["#18181b", "#2563eb", "#059669", "#7c3aed", "#dc2626"];

export function EmbedSettingsModal({
  isOpen,
  onClose,
  isDemoMode = false,
}: EmbedSettingsModalProps) {
  const [bot, setBot] = useState<BotConfig | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);

  // Editable form state
  const [name, setName] = useState("AI Assistant");
  const [welcomeMessage, setWelcomeMessage] = useState(
    "Hi! How can I help you today?"
  );
  const [primaryColor, setPrimaryColor] = useState("#18181b");
  const [originsText, setOriginsText] = useState("");
  const [isActive, setIsActive] = useState(true);

  const syncForm = useCallback((b: BotConfig) => {
    setName(b.name);
    setWelcomeMessage(b.welcomeMessage);
    setPrimaryColor(b.primaryColor);
    setOriginsText(b.allowedOrigins.join("\n"));
    setIsActive(b.isActive);
  }, []);

  useEffect(() => {
    if (!isOpen || isDemoMode) return;

    let cancelled = false;
    async function loadBots() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/bots");
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Failed to load widget settings.");
        }
        if (!cancelled && Array.isArray(data.bots) && data.bots.length > 0) {
          setBot(data.bots[0]);
          syncForm(data.bots[0]);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load widget."
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadBots();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isDemoMode, syncForm]);

  if (!isOpen) return null;

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";

  const embedSnippet = bot
    ? `<script src="${originUrl}/widget.js" data-bot="${bot.publicKey}" defer></script>`
    : "";

  const handleCreateBot = async () => {
    setIsCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/bots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Store Support Assistant",
          welcomeMessage: "Hi! Ask me anything about our policies or products.",
          primaryColor: "#18181b",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.bot) {
        throw new Error(data.message || "Failed to create widget.");
      }
      setBot(data.bot);
      syncForm(data.bot);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create widget.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bot) return;

    setIsSaving(true);
    setError(null);
    setSavedNotice(false);

    const parsedOrigins = originsText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch(`/api/bots/${bot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          welcomeMessage,
          primaryColor,
          allowedOrigins: parsedOrigins,
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.bot) {
        throw new Error(data.message || "Failed to update widget.");
      }
      setBot(data.bot);
      syncForm(data.bot);
      setSavedNotice(true);
      setPreviewNonce((n) => n + 1);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update widget.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopySnippet = async () => {
    if (!embedSnippet) return;
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4">
      <div className="w-full max-w-4xl max-h-[90dvh] bg-white rounded-2xl border border-zinc-200 shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Embed AI Widget
              </h2>
              <p className="text-xs text-zinc-500">
                Add a grounded assistant to any store or website using your uploaded PDFs.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {isDemoMode ? (
            <div className="max-w-lg mx-auto py-8 text-center space-y-4">
              <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-zinc-900">
                  Embed Widget is disabled in Demo Mode
                </h3>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  Sign up for a free account to upload your own business PDFs,
                  configure allowed domains, and copy a 1-line{" "}
                  <code className="px-1 py-0.5 rounded bg-zinc-100 text-zinc-700">
                    &lt;script&gt;
                  </code>{" "}
                  tag for your website.
                </p>
              </div>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition-colors"
              >
                Create free account
              </Link>
            </div>
          ) : isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center text-zinc-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-xs">Loading widget settings...</span>
            </div>
          ) : !bot ? (
            <div className="max-w-md mx-auto py-10 text-center space-y-4">
              <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center mx-auto">
                <Code2 className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-zinc-900">
                  Create your Website Widget
                </h3>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  Visitors on your store or website can ask questions 24/7.
                  Answers are retrieved across all PDFs you upload in KnowledgeLens.
                </p>
              </div>
              {error && (
                <p className="text-xs text-red-600">{error}</p>
              )}
              <button
                type="button"
                onClick={handleCreateBot}
                disabled={isCreating}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
              >
                {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Generate Widget Key</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column: Config & Snippet */}
              <form onSubmit={handleSave} className="space-y-4">
                {error && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-zinc-700">
                    Widget Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={60}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm focus:outline-none focus:border-zinc-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-zinc-700">
                    Welcome Message
                  </label>
                  <textarea
                    rows={2}
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    maxLength={300}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm resize-none focus:outline-none focus:border-zinc-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-zinc-200 cursor-pointer p-0.5 bg-white"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      pattern="^#[0-9a-fA-F]{6}$"
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-mono focus:outline-none focus:border-zinc-400"
                    />
                    <div className="flex items-center gap-1.5 ml-1">
                      {COLOR_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setPrimaryColor(hex)}
                          className="w-5 h-5 rounded-full border border-zinc-200 cursor-pointer"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-zinc-700">
                    Allowed Domains (optional, one per line)
                  </label>
                  <textarea
                    rows={2}
                    value={originsText}
                    onChange={(e) => setOriginsText(e.target.value)}
                    placeholder="https://mystore.com&#10;http://localhost:5500"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-xs font-mono resize-none focus:outline-none focus:border-zinc-400"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Leave empty to allow any domain, or restrict to specific origins.
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded border-zinc-300"
                    />
                    <span>Widget active</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
                  >
                    {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{savedNotice ? "Saved!" : "Save Settings"}</span>
                  </button>
                </div>

                {/* 1-Line Embed Snippet */}
                <div className="pt-3 border-t border-zinc-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-700">
                      1-Line Embed Script
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySnippet}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-zinc-900 text-zinc-100 text-[11px] font-mono overflow-x-auto">
                    {embedSnippet}
                  </pre>
                </div>
              </form>

              {/* Right Column: Live Interactive Preview */}
              <div className="flex flex-col space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-700">
                    Live Widget Preview
                  </span>
                  <a
                    href={`/embed/${bot.publicKey}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900"
                  >
                    <span>Open standalone</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="rounded-2xl border border-zinc-200 overflow-hidden bg-zinc-50 h-[440px]">
                  <iframe
                    key={`${bot.publicKey}-${previewNonce}`}
                    src={`/embed/${bot.publicKey}`}
                    title="Live widget preview"
                    className="w-full h-full border-0"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

