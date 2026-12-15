"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  FileText,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Sparkles,
  ArrowRight,
  BookOpen,
  AlertCircle,
  Loader2,
  Code2,
} from "lucide-react";

type DemoTab = "cited" | "abstention" | "source";

const DEMO_TABS: Array<{
  id: DemoTab;
  label: string;
  question: string;
  answerTitle: string;
  bullets: string[];
  sourceDoc: string;
  sourcePage: number;
  sourceExcerpt: string;
  isAbstention?: boolean;
}> = [
    {
      id: "cited",
      label: "Cited Answer",
      question: "What is the annual learning & home-office stipend?",
      answerTitle: "Here is what the handbook states:",
      bullets: [
        "Employees receive up to $1,000 per year for home-office equipment.",
        "An additional $750 annual learning budget covers courses, books, and conferences.",
        "Receipts must be submitted within 30 days of purchase.",
      ],
      sourceDoc: "Employee_Handbook_2026.pdf",
      sourcePage: 14,
      sourceExcerpt:
        "Section 4.2 — Benefits: Full-time employees are eligible for a $1,000 home-office setup stipend and $750/year for professional development...",
    },
    {
      id: "abstention",
      label: "Refuses to Guess",
      question: "What is the company's stock ticker symbol on NASDAQ?",
      answerTitle: "I couldn't find this in your document.",
      bullets: [
        "The uploaded PDF does not mention any stock ticker symbol or public listing details.",
        "To avoid guessing, Pdf Copilot only answers when matching evidence is found in your files.",
      ],
      sourceDoc: "Employee_Handbook_2026.pdf",
      sourcePage: 1,
      sourceExcerpt:
        "Confidence check: No passage in the document met the 50% relevance threshold, so the assistant safely abstained.",
      isAbstention: true,
    },
    {
      id: "source",
      label: "Exact Page Proof",
      question: "How many days of notice are required before parental leave?",
      answerTitle: "Notice requirement:",
      bullets: [
        "Employees are asked to provide at least 30 days advance notice to HR and their manager.",
        "Emergency or medical exceptions are handled case-by-case.",
      ],
      sourceDoc: "Employee_Handbook_2026.pdf",
      sourcePage: 19,
      sourceExcerpt:
        "Section 6.1 — Parental Leave: Please notify your manager and People Ops at least 30 calendar days prior to your expected leave start date...",
    },
  ];

const VALUE_CARDS = [
  {
    icon: BookOpen,
    title: "Exact Page Citations",
    description:
      "Every answer links to the exact PDF and page number it came from—click any source badge to read the original paragraph.",
  },
  {
    icon: CheckCircle2,
    title: "Strict Document-Only Mode",
    description:
      "General off-topic chat is disabled. If an answer isn't inside your uploaded PDF, the assistant safely abstains instead of guessing.",
  },
  {
    icon: Lock,
    title: "Private & Synced Everywhere",
    description:
      "Each user's PDFs and chat history are isolated to their account and saved securely so you can continue from any device.",
  },
  {
    icon: ShieldCheck,
    title: "Built-In Safety & Limits",
    description:
      "Includes a read-only sandboxed demo (5 msgs / 15 min), PDF signature validation, prompt-injection defense, and per-user rate limits.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Upload any PDF",
    detail: "Drop in a report, resume, policy doc, or study guide (up to 10MB).",
  },
  {
    step: "2",
    title: "Ask in plain English",
    detail: "Type any question—no keywords or manual Ctrl+F searching needed.",
  },
  {
    step: "3",
    title: "Verify with one click",
    detail: "Read the formatted answer and click the page badge to inspect the exact source.",
  },
];

const TECH_STACK = [
  "Next.js 16",
  "React 19",
  "TypeScript",
  "Tailwind CSS v4",
  "PostgreSQL + pgvector",
  "Google Gemini AI",
  "Custom JWT Auth",
  "Zod Validation",
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<DemoTab>("cited");
  const [isStartingDemo, setIsStartingDemo] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  useEffect(() => {
    const resetLoading = () => setIsStartingDemo(false);
    window.addEventListener("pageshow", resetLoading);
    return () => {
      window.removeEventListener("pageshow", resetLoading);
      setIsStartingDemo(false);
    };
  }, []);

  const currentDemo =
    DEMO_TABS.find((t) => t.id === activeTab) ?? DEMO_TABS[0];

  const handleStartDemo = async () => {
    setDemoError(null);
    setIsStartingDemo(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to start instant demo.");
      }
      const target = data.demoDocumentId
        ? `/chat?demo=${encodeURIComponent(data.demoDocumentId)}`
        : "/chat";
      window.location.assign(target);
    } catch (err: unknown) {
      setDemoError(
        err instanceof Error ? err.message : "Unable to start instant demo."
      );
      setIsStartingDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 h-14 border-b border-zinc-200 bg-white/95 backdrop-blur-xs">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center text-white text-[11px] font-semibold tracking-tight">
              KL
            </div>
            <span className="font-semibold text-sm tracking-tight text-zinc-900">
              Pdf Copilot
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-500">
            <a href="#preview" className="hover:text-zinc-900 transition-colors">
              Live Preview
            </a>
            <a href="#features" className="hover:text-zinc-900 transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-zinc-900 transition-colors">
              How it works
            </a>
            <a href="#engineering" className="hover:text-zinc-900 transition-colors">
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
              Try it free
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 pb-12 sm:pt-20 sm:pb-16">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-600">
              <span>AI Document Assistant · Built for Accuracy</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-900 leading-[1.12]">
              Ask questions across your PDFs. Get instant, cited answers.
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
              Upload any report, policy, or manual. Pdf Copilot reads it in seconds,
              answers in clear plain English, and shows the exact page behind every claim—never guessing.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleStartDemo}
                disabled={isStartingDemo}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isStartingDemo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Opening demo workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Try instant demo</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-sm font-medium transition-colors"
              >
                <span>Create free account</span>
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center px-3 py-2.5 text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
              >
                <span>Sign in</span>
              </Link>
            </div>
            <p className="text-xs text-zinc-500">
              Instant demo loads a read-only workspace with{" "}
              <span className="font-medium text-zinc-700">
                Employee_Handbook_2026.pdf
              </span>{" "}
              (no signup required · 5 queries / 15 min) ·{" "}
              <a
                href="/sample-handbook.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-800 underline underline-offset-2 hover:text-zinc-600"
              >
                Preview sample PDF
              </a>
            </p>
            {demoError && (
              <p className="text-xs text-red-600">{demoError}</p>
            )}
          </div>
        </section>

        {/* Interactive Product UI Preview */}
        <section id="preview" className="max-w-5xl mx-auto px-4 sm:px-6 pb-16 border-b border-zinc-100">
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 overflow-hidden shadow-xs">
            {/* Preview Window Bar + Scenario Tabs */}
            <div className="px-4 py-3 border-b border-zinc-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <span className="font-medium text-zinc-900">Interactive Preview</span>
                <span className="text-zinc-300">·</span>
                <span>Click a scenario to see how it behaves</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DEMO_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${activeTab === tab.id
                        ? "bg-zinc-900 text-white"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900"
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mock Workspace Body */}
            <div className="grid grid-cols-1 md:grid-cols-12 bg-white">
              {/* Mini Sidebar */}
              <div className="hidden md:block md:col-span-4 border-r border-zinc-200 bg-zinc-50/60 p-4 space-y-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                    Your Documents
                  </p>
                  <div className="px-2.5 py-2 rounded-lg bg-white border border-zinc-300 flex items-center gap-2 text-xs font-medium text-zinc-800">
                    <FileText className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
                    <span className="truncate">Employee_Handbook_2026.pdf</span>
                  </div>
                  <div className="px-2.5 py-2 rounded-lg text-xs text-zinc-500 flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                    <span className="truncate">Q3_Financial_Report.pdf</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-200 space-y-1.5">
                  <p className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                    Source Excerpt
                  </p>
                  <div className="p-3 rounded-lg bg-white border border-zinc-200 text-[11px] text-zinc-600 leading-relaxed space-y-1">
                    <div className="font-mono text-[10px] text-zinc-400">
                      {currentDemo.isAbstention
                        ? "Guardrail triggered"
                        : `Page ${currentDemo.sourcePage}`}
                    </div>
                    <p>{currentDemo.sourceExcerpt}</p>
                  </div>
                </div>
              </div>

              {/* Mock Chat Canvas */}
              <div className="md:col-span-8 p-5 sm:p-6 space-y-5">
                {/* User Bubble */}
                <div className="flex justify-end">
                  <div className="bg-zinc-100 text-zinc-900 rounded-2xl rounded-br-sm px-4 py-2.5 text-sm max-w-[85%]">
                    {currentDemo.question}
                  </div>
                </div>

                {/* Assistant Reply */}
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 mt-0.5 rounded-md border border-zinc-200 bg-zinc-50 flex items-center justify-center text-[10px] font-semibold text-zinc-700 flex-shrink-0">
                    KL
                  </div>

                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="space-y-2 text-sm text-zinc-800">
                      <p className="font-medium text-zinc-900 flex items-center gap-1.5">
                        {currentDemo.isAbstention && (
                          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                        )}
                        <span>{currentDemo.answerTitle}</span>
                      </p>
                      <ul className="list-disc pl-5 space-y-1 text-zinc-700 text-[13px] leading-relaxed">
                        {currentDemo.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </div>

                    {!currentDemo.isAbstention && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-700">
                        <FileText className="w-3 h-3 text-zinc-500" />
                        <span className="font-medium">{currentDemo.sourceDoc}</span>
                        <span className="text-zinc-400 font-mono">
                          p.{currentDemo.sourcePage}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Plain-English Value Props */}
        <section id="features" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 border-b border-zinc-100">
          <div className="space-y-2 mb-10">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
              Built for Trust, Not Just Demo Day
            </h2>
            <p className="text-sm text-zinc-500 max-w-2xl">
              Most AI chat demos guess when they don&apos;t know. Pdf Copilot is engineered with strict accuracy and security checks.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {VALUE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="p-5 rounded-xl border border-zinc-200 bg-white space-y-2.5"
                >
                  <div className="w-8 h-8 rounded-lg border border-zinc-200 bg-zinc-50 flex items-center justify-center text-zinc-700">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {card.title}
                  </h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Simple 3-Step Flow */}
        <section id="how-it-works" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 border-b border-zinc-100">
          <div className="space-y-2 mb-10">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
              How It Works in 3 Steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-xl border border-zinc-200 bg-zinc-50/50 space-y-2"
              >
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-900 text-white text-xs font-semibold">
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

        {/* Two Dedicated Workspaces: Document Chat + Embed Widget Studio */}
        <section id="widget-studio" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 border-b border-zinc-100">
          <div className="space-y-2 mb-8">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <Code2 className="w-3.5 h-3.5" />
              <span>Two Dedicated Experiences</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
              Personal PDF Chat &amp; Embeddable Store Widget
            </h2>
            <p className="text-sm text-zinc-500 max-w-2xl">
              Keep your personal research PDFs separate from your public website support bot—each workspace has its own isolated knowledge base.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl border border-zinc-200 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Workspace 1 · /chat
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700">
                  Private RAG
                </span>
              </div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Personal Document Intelligence
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Upload contracts, handbooks, or study guides and chat with strict page-level citations, cross-device conversation history, and source chunk inspection.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-zinc-200 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Workspace 2 · /studio
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  1-Line Embed
                </span>
              </div>
              <h3 className="text-sm font-semibold text-zinc-900">
                Website &amp; Store Widget Studio
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Upload store FAQs or return policies, whitelist domains, copy a single{" "}
                <code className="px-1 py-0.5 rounded bg-zinc-100 text-zinc-700">
                  &lt;script&gt;
                </code>{" "}
                tag for any site, and track unanswered visitor questions with 3-tier semantic caching.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                <Link
                  href="/studio"
                  className="font-medium text-zinc-900 underline underline-offset-2 hover:text-zinc-600"
                >
                  Open Widget Studio →
                </Link>
                <a
                  href="/widget-test.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-500 hover:text-zinc-900 underline underline-offset-2"
                >
                  Test Sandbox HTML
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Compact Engineering Summary for Tech Reviewers */}
        <section id="engineering" className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <div className="p-6 sm:p-8 rounded-2xl border border-zinc-200 bg-zinc-50/70 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Under the Hood (For Engineering Teams)</span>
              </div>
              <h2 className="text-lg font-semibold text-zinc-900">
                Full-Stack PERN + Next.js RAG Architecture
              </h2>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Includes custom recursive PDF chunking, 768-dim pgvector HNSW search, 0.50-threshold abstention, XML prompt-injection sanitization, httpOnly JWT cookies, rate limiting, and 60fps requestAnimationFrame streaming.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {TECH_STACK.map((tech) => (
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
                <span>Try live app</span>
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
          <span>Pdf Copilot — AI Document Intelligence</span>
          <span>Ask questions across your PDFs with verifiable page citations</span>
        </div>
      </footer>
    </div>
  );
}
