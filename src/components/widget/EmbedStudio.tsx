"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/auth/session";
import type { DocumentMetadata } from "@/types/document";
import type { BotConfig } from "@/lib/db/bots";
import type { BotAnalyticsSummary } from "@/lib/db/widget-analytics";
import {
  Code2,
  FileText,
  BarChart3,
  Upload,
  Trash2,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
  LogOut,
  User as UserIcon,
  Sparkles,
} from "lucide-react";

interface EmbedStudioProps {
  user: SessionUser;
}

type StudioTab = "knowledge" | "setup" | "analytics";

const COLOR_PRESETS = ["#18181b", "#2563eb", "#059669", "#7c3aed", "#dc2626"];

export function EmbedStudio({ user }: EmbedStudioProps) {
  const router = useRouter();
  const isDemoMode = user.email === "demo@knowledgelens.app";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<StudioTab>("knowledge");

  // Widget Knowledge Base PDFs (purpose="widget")
  const [docs, setDocs] = useState<DocumentMetadata[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(!isDemoMode);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  // Bot Config State
  const [bot, setBot] = useState<BotConfig | null>(null);
  const [isLoadingBot, setIsLoadingBot] = useState(!isDemoMode);
  const [isCreatingBot, setIsCreatingBot] = useState(false);
  const [isSavingBot, setIsSavingBot] = useState(false);
  const [botError, setBotError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);

  const [name, setName] = useState("Store Support Assistant");
  const [welcomeMessage, setWelcomeMessage] = useState(
    "Hi! Ask me anything about our policies or products."
  );
  const [primaryColor, setPrimaryColor] = useState("#18181b");
  const [originsText, setOriginsText] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Analytics State
  const [analytics, setAnalytics] = useState<BotAnalyticsSummary | null>(null);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);

  const syncForm = useCallback((b: BotConfig) => {
    setName(b.name);
    setWelcomeMessage(b.welcomeMessage);
    setPrimaryColor(b.primaryColor);
    setOriginsText(b.allowedOrigins.join("\n"));
    setIsActive(b.isActive);
  }, []);

  useEffect(() => {
    if (isDemoMode) return;
    let cancelled = false;

    async function loadStudioData() {
      try {
        const [docsRes, botsRes] = await Promise.all([
          fetch("/api/documents?purpose=widget"),
          fetch("/api/bots"),
        ]);

        if (docsRes.status === 401 || botsRes.status === 401) {
          if (!cancelled) router.push("/login");
          return;
        }

        const [docsData, botsData] = await Promise.all([
          docsRes.json(),
          botsRes.json(),
        ]);

        if (!cancelled && docsRes.ok && docsData.success) {
          setDocs(docsData.documents ?? []);
        }
        if (
          !cancelled &&
          botsRes.ok &&
          botsData.success &&
          Array.isArray(botsData.bots) &&
          botsData.bots.length > 0
        ) {
          setBot(botsData.bots[0]);
          syncForm(botsData.bots[0]);
        }
      } catch (err) {
        console.error("Failed to load Embed Studio:", err);
      } finally {
        if (!cancelled) {
          setIsLoadingDocs(false);
          setIsLoadingBot(false);
        }
      }
    }

    loadStudioData();
    return () => {
      cancelled = true;
    };
  }, [isDemoMode, router, syncForm]);

  const fetchAnalytics = useCallback(async (botId: string) => {
    setIsLoadingAnalytics(true);
    try {
      const res = await fetch(`/api/bots/${botId}/analytics`);
      const data = await res.json();
      if (res.ok && data.success && data.analytics) {
        setAnalytics(data.analytics);
      }
    } catch {
      // Ignore analytics fetch errors
    } finally {
      setIsLoadingAnalytics(false);
    }
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setDocError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", "widget");

      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.document) {
        throw new Error(data.message || "Failed to upload PDF.");
      }
      setDocs((prev) => [
        data.document,
        ...prev.filter((d) => d.id !== data.document.id),
      ]);
    } catch (err: unknown) {
      setDocError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeletePdf = async (docId: string) => {
    setDocError(null);
    setDeletingDocId(docId);
    try {
      const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to delete document.");
      }
      setDocs((prev) => prev.filter((d) => d.id !== docId));
    } catch (err: unknown) {
      setDocError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingDocId(null);
    }
  };

  const handleCreateBot = async () => {
    setIsCreatingBot(true);
    setBotError(null);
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
      setBotError(err instanceof Error ? err.message : "Failed to create widget.");
    } finally {
      setIsCreatingBot(false);
    }
  };

  const handleSaveBot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bot) return;

    setIsSavingBot(true);
    setBotError(null);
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
        throw new Error(data.message || "Failed to save widget.");
      }
      setBot(data.bot);
      syncForm(data.bot);
      setSavedNotice(true);
      setPreviewNonce((n) => n + 1);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err: unknown) {
      setBotError(err instanceof Error ? err.message : "Failed to save widget.");
    } finally {
      setIsSavingBot(false);
    }
  };

  const originUrl =
    typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";
  const embedSnippet = bot
    ? `<script src="${originUrl}/widget.js" data-bot="${bot.publicKey}" defer></script>`
    : "";

  const handleCopySnippet = async () => {
    if (!embedSnippet) return;
    await navigator.clipboard.writeText(embedSnippet).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-zinc-50/50 text-zinc-900 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 h-14 border-b border-zinc-200 bg-white">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center text-xs font-semibold flex-shrink-0">
              KL
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-sm tracking-tight truncate">
                KnowledgeLens
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
                Widget Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Document Chat</span>
            </Link>

            <div className="flex items-center gap-1.5 pl-2 border-l border-zinc-200">
              <span className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-600 px-1.5 max-w-[120px] truncate">
                <UserIcon className="w-3.5 h-3.5 text-zinc-400" />
                <span className="truncate">{user.name}</span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {isDemoMode ? (
          <div className="max-w-lg mx-auto rounded-2xl border border-zinc-200 bg-white p-8 text-center space-y-4">
            <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-semibold text-zinc-900">
                Embed Widget Studio is disabled in Demo Mode
              </h1>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Create a free account to upload your store or website PDFs,
                generate a widget key, and embed KnowledgeLens on any site.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <Link
                href="/signup"
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium"
              >
                Create free account
              </Link>
              <Link
                href="/chat"
                className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-medium"
              >
                Back to Demo Chat
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Studio Header & Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
                  Website &amp; Store Widget Studio
                </h1>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Manage your public widget&apos;s PDFs, appearance, domain security, and visitor analytics — completely separate from your personal Document Chat.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 self-start">
                <button
                  type="button"
                  onClick={() => setActiveTab("knowledge")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "knowledge"
                      ? "bg-white text-zinc-900 shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Widget PDFs ({docs.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("setup")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "setup"
                      ? "bg-white text-zinc-900 shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Setup &amp; Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("analytics");
                    if (bot) fetchAnalytics(bot.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "analytics"
                      ? "bg-white text-zinc-900 shadow-2xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Analytics</span>
                </button>
              </div>
            </div>

            {/* Tab 1: Widget Knowledge Base PDFs */}
            {activeTab === "knowledge" && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-900">
                      Widget Knowledge Base
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Upload return policies, FAQs, or product guides. Your widget searches across all PDFs listed here.
                    </p>
                  </div>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleUploadPdf}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
                    >
                      {isUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>{isUploading ? "Indexing PDF..." : "Upload Widget PDF"}</span>
                    </button>
                  </div>
                </div>

                {docError && (
                  <div className="flex items-start gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{docError}</span>
                  </div>
                )}

                {isLoadingDocs ? (
                  <div className="py-12 flex items-center justify-center text-xs text-zinc-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading widget PDFs...</span>
                  </div>
                ) : docs.length === 0 ? (
                  <div className="py-12 border border-dashed border-zinc-200 rounded-xl text-center space-y-2">
                    <FileText className="w-6 h-6 text-zinc-300 mx-auto" />
                    <p className="text-xs font-medium text-zinc-700">
                      No widget PDFs uploaded yet
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Upload at least one PDF so your embedded widget can answer visitor questions.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 overflow-hidden">
                    {docs.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 bg-white"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-zinc-900 truncate">
                              {doc.name}
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              {doc.pageCount} pages · {doc.chunkCount} chunks
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePdf(doc.id)}
                          disabled={deletingDocId === doc.id}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                          title="Delete widget PDF"
                        >
                          {deletingDocId === doc.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Tab 2: Setup & Live Preview */}
            {activeTab === "setup" && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-5">
                {isLoadingBot ? (
                  <div className="py-12 flex items-center justify-center text-xs text-zinc-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading widget configuration...</span>
                  </div>
                ) : !bot ? (
                  <div className="max-w-md mx-auto py-10 text-center space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center mx-auto">
                      <Code2 className="w-5 h-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="text-sm font-semibold text-zinc-900">
                        Generate your Website Widget Key
                      </h2>
                      <p className="text-xs text-zinc-500">
                        Create a public widget key to customize colors, allowed
                        domains, and embed it on any website.
                      </p>
                    </div>
                    {botError && (
                      <p className="text-xs text-red-600">{botError}</p>
                    )}
                    <button
                      type="button"
                      onClick={handleCreateBot}
                      disabled={isCreatingBot}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
                    >
                      {isCreatingBot && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>Create Widget</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <form onSubmit={handleSaveBot} className="space-y-4">
                      {botError && (
                        <div className="flex items-start gap-2 p-2.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                          <span>{botError}</span>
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
                          disabled={isSavingBot}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
                        >
                          {isSavingBot && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          <span>{savedNotice ? "Saved!" : "Save Settings"}</span>
                        </button>
                      </div>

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
                      <div className="rounded-2xl border border-zinc-200 overflow-hidden bg-zinc-50 h-[460px]">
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
              </section>
            )}

            {/* Tab 3: Analytics */}
            {activeTab === "analytics" && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-5">
                {!bot ? (
                  <p className="text-xs text-zinc-500 py-8 text-center">
                    Create your widget in the Setup &amp; Preview tab first to track visitor analytics.
                  </p>
                ) : isLoadingAnalytics && !analytics ? (
                  <div className="py-12 flex items-center justify-center text-xs text-zinc-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading analytics...</span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-zinc-900">
                        Visitor Analytics &amp; Knowledge Gaps
                      </h2>
                      <button
                        type="button"
                        onClick={() => fetchAnalytics(bot.id)}
                        disabled={isLoadingAnalytics}
                        className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            isLoadingAnalytics ? "animate-spin" : ""
                          }`}
                        />
                        <span>Refresh</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/60">
                        <p className="text-[11px] text-zinc-500">Total Questions</p>
                        <p className="text-lg font-semibold text-zinc-900 mt-0.5">
                          {analytics?.totalQuestions ?? 0}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/60">
                        <p className="text-[11px] text-zinc-500">Resolution Rate</p>
                        <p className="text-lg font-semibold text-emerald-700 mt-0.5">
                          {analytics?.resolutionRate ?? 100}%
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/60">
                        <p className="text-[11px] text-zinc-500">Unanswered</p>
                        <p className="text-lg font-semibold text-amber-700 mt-0.5">
                          {analytics?.unansweredQuestions ?? 0}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/60">
                        <p className="text-[11px] text-zinc-500">Unique Visitors</p>
                        <p className="text-lg font-semibold text-zinc-900 mt-0.5">
                          {analytics?.uniqueVisitors ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-zinc-800">
                        Unanswered Questions Queue
                      </h3>
                      {!analytics || analytics.recentUnanswered.length === 0 ? (
                        <p className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/40 text-xs text-zinc-500">
                          No unanswered visitor questions yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 overflow-hidden">
                          {analytics.recentUnanswered.map((item) => (
                            <div key={item.id} className="p-3 bg-white space-y-1">
                              <p className="text-xs font-medium text-zinc-900">
                                {item.question}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                                <span>
                                  {new Date(item.createdAt).toLocaleString()}
                                </span>
                                {item.pageUrl && (
                                  <span className="truncate max-w-[260px]">
                                    · {item.pageUrl}
                                  </span>
                                )}
                                {(item.city || item.country) && (
                                  <span>
                                    · {[item.city, item.country].filter(Boolean).join(", ")}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

