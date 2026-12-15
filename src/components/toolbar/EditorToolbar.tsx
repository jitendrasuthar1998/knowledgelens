"use client";

import React, { useRef, useState } from "react";
import {
  Printer,
  RotateCcw,
  Download,
  Upload,
  Layers,
  Eye,
  EyeOff,
  ChevronDown,
  PanelRightOpen,
  FileText,
  Bold,
  Italic,
  Underline,
} from "lucide-react";
import type { InlineFormatType } from "@/components/canvas/EditableText";
import {
  useResumeStore,
  type SectionId,
  type FontSizeOption,
  type LineSpacingOption,
  type ResumeTemplate,
} from "@/store/useResumeStore";

const ACCENT_PRESETS = [
  { label: "Cobalt Blue", value: "#2563eb" },
  { label: "Slate Ink", value: "#0f172a" },
  { label: "Emerald", value: "#059669" },
  { label: "Violet", value: "#7c3aed" },
  { label: "Crimson", value: "#dc2626" },
  { label: "Amber", value: "#d97706" },
];

interface EditorToolbarProps {
  onExportPdf: () => void;
  isSidebarOpen: boolean;
  onOpenSidebar: () => void;
}

export function EditorToolbar({
  onExportPdf,
  isSidebarOpen,
  onOpenSidebar,
}: EditorToolbarProps) {
  const {
    style,
    sectionOrder,
    sectionTitles,
    hiddenSections,
    header,
    summary,
    experience,
    projects,
    skills,
    education,
    setTemplate,
    setFontSize,
    setLineSpacing,
    setAccentColor,
    toggleSectionVisibility,
    resetToSample,
    importResumeData,
  } = useResumeStore();

  const currentTemplate: ResumeTemplate = style.template ?? "modern";

  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJson = () => {
    const payload = {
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
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(header.name || "resume").toLowerCase().replace(/\s+/g, "-")}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        importResumeData(parsed);
        setImportError(null);
      } catch {
        setImportError("Invalid JSON file");
        setTimeout(() => setImportError(null), 3000);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <header className="print:hidden sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
            <FileText className="h-4 w-4" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-sm font-semibold text-zinc-900 leading-none">
              Inline Resume Studio
            </h1>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Click anywhere on the A4 sheet to edit
            </p>
          </div>
        </div>

        {/* Center Formatting Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Template Switcher */}
          <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
            {(
              [
                { id: "modern", label: "Modern" },
                { id: "classic", label: "Classic Serif" },
              ] as Array<{ id: ResumeTemplate; label: string }>
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTemplate(tpl.id)}
                className={`rounded-md px-2.5 py-1 transition ${
                  currentTemplate === tpl.id
                    ? "bg-white font-medium text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>

          {/* Font Size */}
          <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
            {(["compact", "normal", "large"] as FontSizeOption[]).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setFontSize(size)}
                className={`rounded-md px-2 py-1 capitalize transition ${
                  style.fontSize === size
                    ? "bg-white font-medium text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                {size}
              </button>
            ))}
          </div>

          {/* Inline Text Formatting (Bold / Italic / Underline) */}
          <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
            {(
              [
                { type: "bold", label: "Bold (Ctrl+B)", icon: <Bold className="h-3.5 w-3.5" /> },
                { type: "italic", label: "Italic (Ctrl+I)", icon: <Italic className="h-3.5 w-3.5" /> },
                { type: "underline", label: "Underline (Ctrl+U)", icon: <Underline className="h-3.5 w-3.5" /> },
              ] as Array<{ type: InlineFormatType; label: string; icon: React.ReactNode }>
            ).map((btn) => (
              <button
                key={btn.type}
                type="button"
                title={btn.label}
                onMouseDown={(e) => {
                  e.preventDefault();
                  const active = document.activeElement;
                  if (
                    active instanceof HTMLTextAreaElement &&
                    active.dataset.editableText === "true"
                  ) {
                    active.dispatchEvent(
                      new CustomEvent("resume-format-selection", {
                        detail: btn.type,
                      })
                    );
                  }
                }}
                className="rounded-md p-1.5 text-zinc-600 transition hover:bg-white hover:text-zinc-900 hover:shadow-xs"
              >
                {btn.icon}
              </button>
            ))}
          </div>

          {/* Line Spacing */}
          <select
            aria-label="Line spacing"
            value={style.lineSpacing}
            onChange={(e) =>
              setLineSpacing(e.target.value as LineSpacingOption)
            }
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 focus:border-blue-400 focus:outline-none"
          >
            <option value="tight">Tight Spacing</option>
            <option value="normal">Normal Spacing</option>
            <option value="relaxed">Relaxed Spacing</option>
          </select>

          {/* Accent Color */}
          <div className="hidden md:flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1">
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                title={preset.label}
                onClick={() => setAccentColor(preset.value)}
                style={{ backgroundColor: preset.value }}
                className={`h-4 w-4 rounded-full transition-transform ${
                  style.accentColor.toLowerCase() === preset.value
                    ? "scale-110 ring-2 ring-zinc-900 ring-offset-1"
                    : "hover:scale-105"
                }`}
              />
            ))}
            <input
              type="color"
              aria-label="Custom accent color"
              value={style.accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="ml-0.5 h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </div>

          {/* Section Manager Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSectionsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Layers className="h-3.5 w-3.5 text-zinc-500" />
              <span>Sections</span>
              {hiddenSections.length > 0 && (
                <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800">
                  {hiddenSections.length} hidden
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
            </button>

            {sectionsOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setSectionsOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-1.5 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg">
                  <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Toggle Section Visibility
                  </p>
                  {sectionOrder.map((id: SectionId) => {
                    const isHidden = hiddenSections.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleSectionVisibility(id)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100"
                      >
                        <span className="truncate font-medium">
                          {sectionTitles[id]}
                        </span>
                        {isHidden ? (
                          <EyeOff className="h-3.5 w-3.5 text-zinc-400" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {importError && (
            <span className="text-xs font-medium text-rose-600">
              {importError}
            </span>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import JSON backup"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Import</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            title="Export JSON backup"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">JSON</span>
          </button>

          <button
            type="button"
            onClick={() => resetToSample(currentTemplate)}
            title={`Load ${currentTemplate === "classic" ? "Classic Serif" : "Modern"} sample data`}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">
              {currentTemplate === "classic" ? "Load Classic" : "Reset"}
            </span>
          </button>

          {!isSidebarOpen && (
            <button
              type="button"
              onClick={onOpenSidebar}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              <PanelRightOpen className="h-3.5 w-3.5" />
              <span>ATS</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-zinc-800 active:scale-[0.99]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>
    </header>
  );
}

