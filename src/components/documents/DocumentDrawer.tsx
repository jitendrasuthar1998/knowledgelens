"use client";

import React, { useState } from "react";
import {
  DocumentMetadata,
  DocumentChunk,
  DocumentUploadResponse,
} from "@/types/document";
import { DocumentUploader } from "./DocumentUploader";
import { ChunkInspector } from "./ChunkInspector";
import {
  X,
  Layers,
  Sparkles,
  FileText,
  Trash2,
  CheckCircle2,
  Loader2,
  Plus,
  AlertCircle,
} from "lucide-react";

interface DocumentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  document: DocumentMetadata | null;
  documents: DocumentMetadata[];
  chunks: DocumentChunk[];
  isLoadingDocuments: boolean;
  selectingDocumentId: string | null;
  deletingDocumentId: string | null;
  errorMessage: string | null;
  onDocumentLoaded: (res: DocumentUploadResponse) => void;
  onSelectDocument: (documentId: string) => void;
  onDeleteDocument: (documentId: string) => void;
  onDocumentRemoved: () => void;
}

export function DocumentDrawer({
  isOpen,
  onClose,
  document,
  documents,
  chunks,
  isLoadingDocuments,
  selectingDocumentId,
  deletingDocumentId,
  errorMessage,
  onDocumentLoaded,
  onSelectDocument,
  onDeleteDocument,
  onDocumentRemoved,
}: DocumentDrawerProps) {
  const [showUploader, setShowUploader] = useState(false);

  if (!isOpen) return null;

  const handleUploadSuccess = (res: DocumentUploadResponse) => {
    setShowUploader(false);
    onDocumentLoaded(res);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs transition-opacity animate-fade-in">
      {/* Backdrop click to dismiss */}
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      {/* Slide-over panel */}
      <div className="relative w-full max-w-lg bg-slate-950 border-l border-slate-800 shadow-2xl h-full flex flex-col z-10 animate-slide-left">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-slate-900/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                Document Intelligence
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  {documents.length} Saved
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Multi-Document Vector Store & Chunk Inspector
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-850 transition-colors"
            title="Close Drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {errorMessage && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-500/30 bg-rose-950/40 text-rose-300 text-xs">
                    <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Saved Documents Switcher */}
                {(isLoadingDocuments || documents.length > 0) && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Saved Documents
                      </h4>
                      {document && (
                        <button
                          onClick={() => setShowUploader((prev) => !prev)}
                          className="flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{showUploader ? "Hide Uploader" : "Upload New"}</span>
                        </button>
                      )}
                    </div>

                    {isLoadingDocuments ? (
                      <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-900/50 border border-slate-800 text-xs text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                        <span>Loading saved documents...</span>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {documents.map((doc) => {
                          const isActive = document?.id === doc.id;
                          const isSelecting = selectingDocumentId === doc.id;
                          const isDeleting = deletingDocumentId === doc.id;

                          return (
                            <div
                              key={doc.id}
                              className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all ${isActive
                                  ? "bg-cyan-950/40 border-cyan-500/40"
                                  : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                                }`}
                            >
                              <button
                                type="button"
                                onClick={() => onSelectDocument(doc.id)}
                                disabled={isSelecting || isDeleting}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left disabled:opacity-60"
                              >
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isActive
                                      ? "bg-cyan-500/20 text-cyan-400"
                                      : "bg-slate-800 text-slate-400"
                                    }`}
                                >
                                  {isSelecting ? (
                                    <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                                  ) : (
                                    <FileText className="w-4 h-4" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="text-xs font-medium text-slate-200 truncate"
                                      title={doc.name}
                                    >
                                      {doc.name}
                                    </span>
                                    {isActive && (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-500 font-mono">
                                    {doc.pageCount} pages • {doc.chunkCount} chunks
                                  </p>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeleteDocument(doc.id)}
                                disabled={isDeleting || isSelecting}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                                title={`Delete ${doc.name} permanently`}
                              >
                                {isDeleting ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
          )}

                {/* Upload New Document Section */}
                {(!document || showUploader) && (
                  <div className="space-y-4">
                    {!document && (
                      <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800 text-xs text-slate-400 space-y-1.5">
                        <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                          How Ingestion Works:
                        </p>
                        <p className="leading-relaxed text-slate-400">
                          Upload a PDF. Our server verifies standard{" "}
                          <code className="text-cyan-300">%PDF-</code> magic bytes,
                          extracts digital text page-by-page, chunks it with sliding
                          overlap, and stores 768-dim embeddings in pgvector.
                        </p>
                      </div>
                    )}

                    <DocumentUploader onUploadSuccess={handleUploadSuccess} />
                  </div>
                )}

                {/* Active Document Chunk Inspector */}
                {document && (
                  <div className="space-y-4">
                    <ChunkInspector
                      document={document}
                      chunks={chunks}
                      onRemoveDocument={onDocumentRemoved}
                    />
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-800/80 bg-slate-950 text-center">
                <p className="text-[11px] text-slate-500 font-mono">
                  {document
                      ? `Active RAG Context: ${document.name} (${chunks.length} chunks)`
                      : documents.length > 0
                        ? "Select a saved document above or upload a new PDF."
                        : "No document loaded yet. Upload a PDF to begin."}
                </p>
              </div>
            </div>
    </div>
        );
}
