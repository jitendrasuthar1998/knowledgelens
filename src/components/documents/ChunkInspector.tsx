"use client";

import React, { useState } from "react";
import { DocumentMetadata, DocumentChunk } from "@/types/document";
import { FileText, Search, Trash2, ChevronDown, ChevronUp } from "lucide-react";

interface ChunkInspectorProps {
  document: DocumentMetadata;
  chunks: DocumentChunk[];
  onRemoveDocument: () => void;
}

export function ChunkInspector({
  document,
  chunks,
  onRemoveDocument,
}: ChunkInspectorProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPage, setSelectedPage] = useState<number | "all">("all");
  const [expandedChunkId, setExpandedChunkId] = useState<string | null>(null);

  // Filter chunks based on search query and page filter
  const filteredChunks = chunks.filter((chunk) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      chunk.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPage =
      selectedPage === "all" || chunk.pageNumber === selectedPage;
    return matchesSearch && matchesPage;
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const pagesList = Array.from(
    new Set(chunks.map((c) => c.pageNumber))
  ).sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-zinc-600 flex-shrink-0" />
            <div className="min-w-0">
              <h4 className="text-xs font-semibold text-zinc-900 truncate" title={document.name}>
                {document.name}
              </h4>
              <p className="text-[11px] text-zinc-500">
                {formatFileSize(document.size)} · {document.pageCount} pages · {document.chunkCount} chunks
              </p>
            </div>
          </div>

          <button
            onClick={onRemoveDocument}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 transition-colors cursor-pointer"
            title="Deselect active document"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Deselect</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search passages..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-400"
          />
        </div>

        {pagesList.length > 1 && (
          <select
            value={selectedPage}
            onChange={(e) =>
              setSelectedPage(
                e.target.value === "all" ? "all" : Number(e.target.value)
              )
            }
            className="px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-700 focus:outline-none focus:border-zinc-400"
          >
            <option value="all">All pages ({pagesList.length})</option>
            {pagesList.map((pg) => (
              <option key={pg} value={pg}>
                Page {pg}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
        {filteredChunks.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-400 rounded-xl border border-zinc-200 bg-zinc-50">
            No passages match your filter.
          </div>
        ) : (
          filteredChunks.map((chunk) => {
            const isExpanded = expandedChunkId === chunk.id;
            return (
              <div
                key={chunk.id}
                className="p-3 rounded-xl bg-white border border-zinc-200 hover:border-zinc-300 transition-colors text-xs space-y-1.5"
              >
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() =>
                    setExpandedChunkId(isExpanded ? null : chunk.id)
                  }
                >
                  <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
                    <span className="font-medium text-zinc-700">
                      #{chunk.chunkIndex}
                    </span>
                    <span>·</span>
                    <span>Page {chunk.pageNumber}</span>
                    <span>·</span>
                    <span>{chunk.characterCount} chars</span>
                  </div>

                  <button className="text-zinc-400 hover:text-zinc-700">
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div
                  className={`text-zinc-700 leading-relaxed text-xs ${
                    !isExpanded ? "line-clamp-2" : ""
                  }`}
                >
                  {chunk.content}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
