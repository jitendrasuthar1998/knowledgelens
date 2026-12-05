"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  FileCheck2,
  Lock,
  Gauge,
  Database,
  Layers,
  AlertTriangle,
  Zap,
  Code2,
  ArrowRight,
} from "lucide-react";

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "PDF Ingestion & Validation",
    detail:
      "Verifies PDF- magic bytes and 10MB cap, extracts text page-by-page via unpdf, rejects scanned PDFs, and splits into 600-char chunks with 120-char overlap.",
  },
  {
    step: "02",
    title: "Vector Indexing (pgvector)",
    detail:
      "Generates 768-dim Matryoshka embeddings (gemini-embedding-001) and stores them in PostgreSQL with an HNSW cosine distance (<=>) index.",
  },
  {
    step: "03",
    title: "Guarded Retrieval & Abstention",
    detail:
      "Retrieves Top-5 user-scoped chunks, filters by >= 0.50 cosine similarity, and switches to explicit abstention when context is insufficient.",
  },
  {
    step: "04",
    title: "60fps Streaming & Sync",
    detail:
      "Streams tokens via ReadableStream + requestAnimationFrame, persists messages via TransformStream flush(), and renders XSS-safe Markdown + citations.",
  },
];

const GUARDRAILS = [
  {
    icon: AlertTriangle,
    title: "Hallucination Abstention (0.50 Cutoff)",
    description:
      "Chunks below the 0.50 cosine similarity threshold are discarded. If no confident match exists, the model explicitly abstains instead of guessing.",
  },
  {
    icon: ShieldCheck,
    title: "Prompt-Injection Defense",
    description:
      "Document text is sanitized via sanitizeDocumentContent() and wrapped inside <document_context> XML delimiters with system-instruction primacy.",
  },
  {
    icon: Lock,
    title: "Custom httpOnly JWT Auth",
    description:
      "Passwords hashed with bcryptjs (cost 12); 7-day HS256 JWTs (jose) stored in httpOnly, sameSite=lax cookies—zero localStorage token exposure.",
  },
  {
    icon: Database,
    title: "Multi-Tenant IDOR Isolation",
    description:
      "Every SQL query and pgvector similarity search enforces user_id ownership across documents, chunks, and cross-device conversations.",
  },
  {
    icon: FileCheck2,
    title: "Binary Magic-Byte File Security",
    description:
      "Rejects spoofed extensions by inspecting raw %PDF- binary headers (0x25 0x50 0x44 0x46 0x2D) alongside 10MB size limits and Zod 4 validation.",
  },
  {
    icon: Gauge,
    title: "API Rate Limiting (429)",
    description:
      "Fixed-window rate limits per user and IP (20/min chat, 5/10min uploads, 10/15min auth) with Retry-After headers protect backend and API quota.",
  },
];

const ENGINEERING_HIGHLIGHTS = [
  {
    icon: Zap,
    metric: "60fps",
    label: "rAF Stream Batching",
    detail:
      "Buffers ReadableStream chunks in useRef and flushes at animation frame rate into an isolated StreamingBubble, keeping historical MessageList at 0 re-renders.",
  },
  {
    icon: Layers,
    metric: "30m LRU",
    label: "Query Embedding Cache",
    detail:
      "In-memory 200-entry LRU/TTL cache eliminates redundant Gemini embedding API calls for repeated or normalized queries.",
  },
  {
    icon: Code2,
    metric: "Zero XSS",
    label: "Pure React Markdown",
    detail:
      "Custom Markdown renderer parses headings, lists, and fenced code blocks into React elements without dangerouslySetInnerHTML, paired with clickable page citations.",
  },
];

const STACK_ITEMS = [
  "Next.js 16 (App Router)",
  "React 19",
  "TypeScript 5",
  "Tailwind CSS v4",
  "PostgreSQL + pgvector (HNSW)",
  "Google Gemini (2.5-flash & embedding-001)",
  "Zod 4",
  "bcryptjs + jose (JWT)",
  "unpdf",
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Sticky Top Nav */}
      <header className="sticky top-0 z-30 h-14 border-b border-zinc-200 bg-white/95 backdrop-blur-xs">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center text-white text-[11px] font-semibold tracking-tight">
              KL
            </div>
            <span className="font-semibold text-sm tracking-tight text-zinc-900">
              KnowledgeLens
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-500">
            <a href="#architecture" className="hover:text-zinc-900 transition-colors">
              Architecture
            </a>
            <a href="#guardrails" className="hover:text-zinc-900 transition-colors">
              Security &amp; Guardrails
            </a>
            <a href="#performance" className="hover:text-zinc-900 transition-colors">
              Performance
            </a>
            <a href="#stack" className="hover:text-zinc-900 transition-colors">
              Tech Stack
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white transition-colors"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-14 sm:pt-24 sm:pb-20 border-b border-zinc-100">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-600">
              <span>PERN + Next.js 16 + pgvector RAG Platform</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-900 leading-[1.12]">
              Document intelligence with verifiable citations and production guardrails.
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
              KnowledgeLens is a full-stack AI workspace built from first principles—combining
              custom <code className="text-sm font-mono bg-zinc-100 px-1.5 py-0.5 rounded">httpOnly</code> JWT
              auth, PostgreSQL HNSW vector search, anti-hallucination abstention, and 60fps token streaming.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium transition-colors"
              >
                <span>Create free account</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-sm font-medium transition-colors"
              >
                <span>Sign in</span>
              </Link>
              <a
                href="#architecture"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
              >
                <span>Inspect architecture</span>
              </a>
            </div>
          </div>
        </section>

        {/* End-to-End RAG Architecture */}
        <section id="architecture" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 border-b border-zinc-100">
          <div className="space-y-2 mb-10">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
              End-to-End RAG Pipeline
            </h2>
            <p className="text-sm text-zinc-500 max-w-2xl">
              Implemented directly with Node.js, PostgreSQL + pgvector, and the Gemini SDK—no black-box orchestration wrappers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PIPELINE_STEPS.map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-xl border border-zinc-200 bg-zinc-50/50 space-y-2.5"
              >
                <span className="text-xs font-mono font-semibold text-zinc-400">
                  {item.step}
                </span>
                <h3 className="text-sm font-semibold text-zinc-900">
                  {item.title}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Security & AI Guardrails */}
        <section id="guardrails" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 border-b border-zinc-100">
          <div className="space-y-2 mb-10">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
              Security &amp; AI Guardrails
            </h2>
            <p className="text-sm text-zinc-500 max-w-2xl">
              Built to handle untrusted PDFs, multi-tenant user isolation, and adversarial prompts safely.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {GUARDRAILS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 rounded-xl border border-zinc-200 bg-white space-y-2.5"
                >
                  <div className="w-8 h-8 rounded-lg border border-zinc-200 bg-zinc-50 flex items-center justify-center text-zinc-700">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {item.title}
                  </h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Performance & Frontend Engineering */}
        <section id="performance" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 border-b border-zinc-100">
          <div className="space-y-2 mb-10">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
              Frontend &amp; Latency Engineering
            </h2>
            <p className="text-sm text-zinc-500 max-w-2xl">
              Engineered to keep UI rendering smooth during token streaming and minimize redundant API round-trips.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ENGINEERING_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="p-5 rounded-xl border border-zinc-200 bg-zinc-50/50 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-semibold font-mono text-zinc-900">
                      {item.metric}
                    </span>
                    <Icon className="w-4 h-4 text-zinc-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {item.label}
                  </h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Tech Stack */}
        <section id="stack" className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <div className="p-6 sm:p-8 rounded-2xl border border-zinc-200 bg-zinc-50/70 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-lg">
              <h2 className="text-lg font-semibold text-zinc-900">
                Production Tech Stack
              </h2>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Cross-device PostgreSQL persistence for users, uploaded documents, vector chunks, and document-scoped chat threads.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {STACK_ITEMS.map((tech) => (
                  <span
                    key={tech}
                    className="px-2.5 py-1 rounded-md bg-white border border-zinc-200 text-xs font-medium text-zinc-700"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 flex-shrink-0">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition-colors"
              >
                <span>Launch app</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 text-xs font-medium transition-colors"
              >
                <span>Sign in</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 py-6 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-400">
          <span>KnowledgeLens — AI Document Intelligence</span>
          <span>Built with Next.js 16, React 19, PostgreSQL + pgvector &amp; Gemini</span>
        </div>
      </footer>
    </div>
  );
}

