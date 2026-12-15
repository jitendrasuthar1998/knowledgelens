"use client";

import React, { useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { EditorToolbar } from "@/components/toolbar/EditorToolbar";
import { ResumeCanvas } from "@/components/canvas/ResumeCanvas";
import { AtsSidebar } from "@/components/ats/AtsSidebar";
import { useResumeStore } from "@/store/useResumeStore";

export default function ResumeBuilderPage() {
  const resumeRef = useRef<HTMLDivElement>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isHydrated, setIsHydrated] = useState(false);

  const name = useResumeStore((s) => s.header.name);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  const handlePrint = useReactToPrint({
    contentRef: resumeRef,
    documentTitle: `${(name || "Resume").trim().replace(/\s+/g, "_")}_Resume`,
  });

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-900 print:bg-white">
      <EditorToolbar
        onExportPdf={() => handlePrint()}
        isSidebarOpen={isSidebarOpen}
        onOpenSidebar={() => setIsSidebarOpen(true)}
      />

      <div className="mx-auto flex max-w-[1600px] flex-col lg:flex-row">
        {/* Main A4 Canvas Area */}
        <main className="flex-1 overflow-x-auto px-4 py-8 sm:px-8 print:overflow-visible print:p-0">
          {isHydrated ? (
            <ResumeCanvas ref={resumeRef} />
          ) : (
            <div className="mx-auto h-[297mm] w-[210mm] animate-pulse rounded-sm bg-white p-12 shadow-sm ring-1 ring-zinc-200/80">
              <div className="h-7 w-56 rounded bg-zinc-200" />
              <div className="mt-2 h-4 w-72 rounded bg-zinc-100" />
              <div className="mt-8 space-y-4">
                <div className="h-4 w-full rounded bg-zinc-100" />
                <div className="h-4 w-5/6 rounded bg-zinc-100" />
                <div className="h-4 w-4/6 rounded bg-zinc-100" />
              </div>
            </div>
          )}
        </main>

        {/* Right Collapsible ATS Keyword Analyzer */}
        <AtsSidebar
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen((prev) => !prev)}
        />
      </div>
    </div>
  );
}

