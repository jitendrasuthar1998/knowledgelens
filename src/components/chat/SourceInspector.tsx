"use client";

import { ParsedCitation } from "@/lib/ai/rag";
import { DocumentChunk } from "@/types/document";
import { X, FileText } from "lucide-react";

interface SourceInspectorProps {
  citation: ParsedCitation | null;
  chunks: DocumentChunk[];
  onClose: () => void;
}

export function SourceInspector({
  citation,
  chunks,
  onClose,
}: SourceInspectorProps) {
  if (!citation) return null;

  const matchingChunks = chunks.filter(
    (c) =>
      c.pageNumber === citation.pageNumber &&
      c.documentName === citation.documentName
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/30">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-2xl mx-4 bg-white border border-zinc-200 rounded-2xl shadow-xl z-10 flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-zinc-900">Source</h3>
            <p className="text-xs text-zinc-500 flex items-center gap-1.5 truncate">
              <FileText className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{citation.documentName}</span>
              <span className="text-zinc-400">· Page {citation.pageNumber}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-zinc-50/50">
          {matchingChunks.length === 0 ? (
            <div className="text-center py-8 text-zinc-500 text-sm">
              <p>No matching chunks found for this citation.</p>
              <p className="text-xs text-zinc-400 mt-1">
                Select the document to inspect its extracted passages.
              </p>
            </div>
          ) : (
            matchingChunks.map((chunk) => (
              <div
                key={chunk.id}
                className="p-4 rounded-xl bg-white border border-zinc-200 space-y-2"
              >
                <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
                  <span className="font-medium text-zinc-700">
                    Chunk #{chunk.chunkIndex}
                  </span>
                  <span>·</span>
                  <span>Page {chunk.pageNumber}</span>
                  <span>·</span>
                  <span>{chunk.characterCount} chars</span>
                </div>

                <div className="text-sm text-zinc-700 leading-relaxed whitespace-pre-wrap">
                  {chunk.content}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
