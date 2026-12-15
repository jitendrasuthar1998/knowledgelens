"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  FileSearch,
  Trash2,
  Bot,
  Loader2,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import {
  analyzeResumeAgainstJD,
  flattenResumeText,
} from "@/lib/atsAnalyzer";

interface AiAuditResult {
  score: number;
  summary: string;
  matchedSkills: string[];
  missingSkills: string[];
  suggestions: string[];
}

const SAMPLE_JD = `We are looking for a Senior Frontend Engineer to join our Core Product team.

Requirements:
- 5+ years of experience with TypeScript, React, and Next.js (App Router)
- Strong mastery of Tailwind CSS, Design Systems, and Web Accessibility (WCAG)
- Experience building and consuming REST API and GraphQL endpoints
- Solid understanding of State Management (Zustand or Redux), Core Web Vitals, and Performance Optimization
- Familiarity with PostgreSQL, Redis, Docker, and CI/CD (GitHub Actions)
- Experience with automated Unit Testing (Vitest/Jest) and E2E Testing (Playwright)
- Strong System Design, Code Review, and Cross-functional collaboration skills`;

interface AtsSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

export function AtsSidebar({ isOpen, onToggle }: AtsSidebarProps) {
  const [jdText, setJdText] = useState<string>("");
  const [copiedKeyword, setCopiedKeyword] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiAuditResult | null>(null);

  const header = useResumeStore((s) => s.header);
  const summary = useResumeStore((s) => s.summary);
  const sectionOrder = useResumeStore((s) => s.sectionOrder);
  const sectionTitles = useResumeStore((s) => s.sectionTitles);
  const hiddenSections = useResumeStore((s) => s.hiddenSections);
  const experience = useResumeStore((s) => s.experience);
  const projects = useResumeStore((s) => s.projects);
  const skills = useResumeStore((s) => s.skills);
  const education = useResumeStore((s) => s.education);
  const style = useResumeStore((s) => s.style);

  const analysis = useMemo(
    () =>
      analyzeResumeAgainstJD(
        {
          header,
          summary,
          sectionOrder,
          sectionTitles,
          hiddenSections,
          experience,
          projects,
          skills,
          education,
          style,
        },
        jdText
      ),
    [
      header,
      summary,
      sectionOrder,
      sectionTitles,
      hiddenSections,
      experience,
      projects,
      skills,
      education,
      style,
      jdText,
    ]
  );

  const handleCopyKeyword = async (keyword: string) => {
    try {
      await navigator.clipboard.writeText(keyword);
      setCopiedKeyword(keyword);
      setTimeout(() => {
        setCopiedKeyword((prev) => (prev === keyword ? null : prev));
      }, 1500);
    } catch {
      // Clipboard API unavailable in non-HTTPS contexts
    }
  };

  const handleRunAiAudit = async () => {
    if (!jdText.trim() || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const resumeText = flattenResumeText({
        header,
        summary,
        sectionOrder,
        sectionTitles,
        hiddenSections,
        experience,
        projects,
        skills,
        education,
        style,
      });
      const res = await fetch("/api/ats/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jdText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || "AI audit failed.");
      } else {
        setAiResult(data);
      }
    } catch {
      setAiError("Network error while running AI audit.");
    } finally {
      setAiLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <div className="print:hidden sticky top-16 flex h-fit flex-col items-center border-l border-zinc-200 bg-white p-2">
        <button
          type="button"
          onClick={onToggle}
          title="Open ATS Keyword Analyzer"
          className="flex flex-col items-center gap-2 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
        >
          <PanelRightOpen className="h-5 w-5" />
          <span className="text-[11px] font-semibold [writing-mode:vertical-rl]">
            ATS Analyzer
          </span>
        </button>
      </div>
    );
  }

  const scoreColor =
    analysis.score >= 75
      ? "text-emerald-600"
      : analysis.score >= 45
        ? "text-amber-600"
        : "text-rose-600";

  const barColor =
    analysis.score >= 75
      ? "bg-emerald-500"
      : analysis.score >= 45
        ? "bg-amber-500"
        : "bg-rose-500";

  return (
    <aside className="print:hidden w-full shrink-0 border-l border-zinc-200 bg-white lg:w-[360px] xl:w-[390px]">
      <div className="sticky top-14 flex h-[calc(100vh-3.5rem)] flex-col overflow-y-auto p-4">
        {/* Sidebar Header */}
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-blue-600">
              <FileSearch className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                ATS Keyword Analyzer
              </h2>
              <p className="text-[11px] text-zinc-500">
                Live client-side match as you edit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggle}
            title="Collapse sidebar"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>

        {/* JD Input */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="jd-input"
              className="text-xs font-medium text-zinc-700"
            >
              Target Job Description
            </label>
            <div className="flex items-center gap-2">
              {jdText && (
                <button
                  type="button"
                  onClick={() => {
                    setJdText("");
                    setAiResult(null);
                    setAiError(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setJdText(SAMPLE_JD)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700"
              >
                <Sparkles className="h-3 w-3" />
                Sample JD
              </button>
            </div>
          </div>
          <textarea
            id="jd-input"
            rows={5}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste a job description here to extract keywords and check your live ATS match score..."
            className="w-full resize-y rounded-lg border border-zinc-200 bg-zinc-50/70 p-2.5 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {/* ATS Score Card */}
        <div className="mb-4 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              ATS Match Score
            </span>
            {analysis.totalKeywords > 0 ? (
              <span className={`text-2xl font-bold tabular-nums ${scoreColor}`}>
                {analysis.score}%
              </span>
            ) : (
              <span className="text-sm font-medium text-zinc-400">—</span>
            )}
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div
              className={`h-full transition-all duration-300 ${barColor}`}
              style={{
                width: `${analysis.totalKeywords > 0 ? analysis.score : 0}%`,
              }}
            />
          </div>

          <p className="mt-2 text-[11px] text-zinc-500">
            {analysis.totalKeywords > 0
              ? `Matched ${analysis.matchedKeywords.length} of ${analysis.totalKeywords} weighted skills`
              : "Paste a job description above to calculate keyword & TF-IDF match."}
          </p>

          {analysis.totalKeywords > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-zinc-200/80 pt-2.5 text-center">
              <div>
                <div className="text-[10px] font-medium text-zinc-400">
                  Skills (55%)
                </div>
                <div className="text-xs font-semibold text-zinc-800 tabular-nums">
                  {analysis.breakdown.keywordScore}%
                </div>
              </div>
              <div>
                <div className="text-[10px] font-medium text-zinc-400">
                  TF-IDF (30%)
                </div>
                <div className="text-xs font-semibold text-zinc-800 tabular-nums">
                  {analysis.breakdown.similarityScore}%
                </div>
              </div>
              <div>
                <div className="text-[10px] font-medium text-zinc-400">
                  Impact (15%)
                </div>
                <div className="text-xs font-semibold text-zinc-800 tabular-nums">
                  {analysis.breakdown.impactScore}%
                </div>
              </div>
            </div>
          )}

          {jdText.trim().length >= 20 && (
            <button
              type="button"
              onClick={handleRunAiAudit}
              disabled={aiLoading}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Running Gemini AI Audit...</span>
                </>
              ) : (
                <>
                  <Bot className="h-3.5 w-3.5" />
                  <span>Run AI Deep Audit (Gemini)</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* AI Deep Audit Results */}
        {aiError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {aiError}
          </div>
        )}

        {aiResult && (
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900">
                <Bot className="h-3.5 w-3.5 text-blue-600" />
                AI Semantic ATS Score
              </span>
              <span className="text-lg font-bold text-blue-700 tabular-nums">
                {aiResult.score}%
              </span>
            </div>
            <p className="mb-2.5 text-[11px] leading-relaxed text-zinc-700">
              {aiResult.summary}
            </p>
            {aiResult.missingSkills.length > 0 && (
              <div className="mb-2.5">
                <span className="mb-1 block text-[10.5px] font-semibold text-zinc-700">
                  AI Missing Skills
                </span>
                <div className="flex flex-wrap gap-1">
                  {aiResult.missingSkills.map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => handleCopyKeyword(sk)}
                      className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800 hover:bg-amber-100"
                    >
                      {sk}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {aiResult.suggestions.length > 0 && (
              <div>
                <span className="mb-1 block text-[10.5px] font-semibold text-zinc-700">
                  Actionable Edits
                </span>
                <ul className="list-disc space-y-1 pl-4 text-[11px] text-zinc-700">
                  {aiResult.suggestions.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Keywords Breakdown */}
        {analysis.totalKeywords > 0 && (
          <div className="mb-5 space-y-4">
            {/* Missing Keywords */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-800">
                  Missing Keywords ({analysis.missingKeywords.length})
                </span>
                <span className="text-[10px] text-zinc-400">
                  Click pill to copy
                </span>
              </div>
              {analysis.missingKeywords.length === 0 ? (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  All extracted JD keywords are present in your resume!
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {analysis.missingKeywords.map((kw) => {
                    const isCopied = copiedKeyword === kw;
                    return (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => handleCopyKeyword(kw)}
                        title="Click to copy keyword"
                        className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 transition hover:border-amber-300 hover:bg-amber-100"
                      >
                        <span>{kw}</span>
                        {isCopied ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-2.5 w-2.5 opacity-60" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Matched Keywords */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-zinc-800">
                Matched Keywords ({analysis.matchedKeywords.length})
              </span>
              {analysis.matchedKeywords.length === 0 ? (
                <p className="text-xs text-zinc-400">No matches yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {analysis.matchedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                    >
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      {kw}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Quick ATS Health Checks */}
        <div className="mt-auto border-t border-zinc-200 pt-4">
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Resume Health Checks
          </h3>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              {analysis.healthChecks.wordCountStatus === "optimal" ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              )}
              <div>
                <span className="font-medium text-zinc-800">
                  Word Count: {analysis.healthChecks.wordCount}
                </span>
                <p className="text-[11px] text-zinc-500">
                  {analysis.healthChecks.wordCountStatus === "optimal"
                    ? "Optimal 400–700 word range for 1-page ATS."
                    : analysis.healthChecks.wordCountStatus === "low"
                      ? "Aim for 400–700 words with richer bullet details."
                      : "Above 700 words — consider tightening bullets."}
                </p>
              </div>
            </li>

            <li className="flex items-start gap-2">
              {analysis.healthChecks.hasContactLinks ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
              )}
              <div>
                <span className="font-medium text-zinc-800">
                  Contact &amp; Profile Links
                </span>
                <p className="text-[11px] text-zinc-500">
                  {analysis.healthChecks.hasContactLinks
                    ? "Email and profile/phone links present."
                    : "Add an email and at least one phone or profile link."}
                </p>
              </div>
            </li>

            <li className="flex items-start gap-2">
              {analysis.healthChecks.hasStrongActionVerbs ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              )}
              <div>
                <span className="font-medium text-zinc-800">
                  Action Verbs ({analysis.healthChecks.actionVerbCount} found)
                </span>
                <p className="text-[11px] text-zinc-500">
                  Start bullets with strong verbs (Architected, Led, Optimized).
                </p>
              </div>
            </li>

            <li className="flex items-start gap-2">
              {analysis.healthChecks.hasQuantifiedMetrics ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              )}
              <div>
                <span className="font-medium text-zinc-800">
                  Quantified Metrics ({analysis.healthChecks.metricsCount}{" "}
                  found)
                </span>
                <p className="text-[11px] text-zinc-500">
                  Include numbers (%, $, ms, k+) to prove measurable impact.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </aside>
  );
}

