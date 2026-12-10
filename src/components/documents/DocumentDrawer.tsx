"use client";

import React, { useState } from "react";
import {
  DocumentMetadata,
  DocumentChunk,
  DocumentUploadResponse,
} from "@/types/document";
import { DocumentUploader } from "./DocumentUploader";
import { ChunkInspector } from "./ChunkInspector";
import { DocumentListSkeleton } from "@/components/ui/Skeletons";
import {
  X,
  FileText,
  Trash2,
  Check,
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
  isDemoMode?: boolean;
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
  isDemoMode = false,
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
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/25">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-lg bg-white border-l border-zinc-200 shadow-2xl h-full flex flex-col z-10">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Documents</h3>
            <p className="text-xs text-zinc-500">
              {documents.length} uploaded
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {errorMessage && (
            <div className="flex items-start gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {(isLoadingDocuments || documents.length > 0) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-medium text-zinc-500">Library</h4>
                {document && !isDemoMode && (
                  <button
                    onClick={() => setShowUploader((prev) => !prev)}
                    className="flex items-center gap-1 text-xs font-medium text-zinc-700 hover:text-zinc-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showUploader ? "Cancel" : "Upload PDF"}</span>
                  </button>
                )}
              </div>

              {isLoadingDocuments ? (
                <DocumentListSkeleton />
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {documents.map((doc) => {
                    const isActive = document?.id === doc.id;
                    const isSelecting = selectingDocumentId === doc.id;
                    const isDeleting = deletingDocumentId === doc.id;

                    return (
                      <div
                        key={doc.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors ${
                          isActive
                            ? "bg-zinc-100 border-zinc-300"
                            : "bg-white border-zinc-200 hover:bg-zinc-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectDocument(doc.id)}
                          disabled={isSelecting || isDeleting}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left disabled:opacity-60 cursor-pointer"
                        >
                          {isSelecting ? (
                            <Loader2 className="w-4 h-4 animate-spin text-zinc-600 flex-shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 text-zinc-500 flex-shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-xs font-medium text-zinc-800 truncate"
                                title={doc.name}
                              >
                                {doc.name}
                              </span>
                              {isActive && (
                                <Check className="w-3.5 h-3.5 text-zinc-700 flex-shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-400">
                              {doc.pageCount} pages · {doc.chunkCount} chunks
                            </p>
                          </div>
                        </button>

                        {!isDemoMode && (
                          <button
                            type="button"
                            onClick={() => onDeleteDocument(doc.id)}
                            disabled={isDeleting || isSelecting}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50 cursor-pointer"
                            title={`Delete ${doc.name}`}
                          >
                            {isDeleting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {isDemoMode ? (
            <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-600">
              Demo mode is read-only. Create a free account to upload or delete your own PDFs.
            </div>
          ) : (
            (!document || showUploader) && (
              <DocumentUploader onUploadSuccess={handleUploadSuccess} />
            )
          )}

          {document && (
            <ChunkInspector
              document={document}
              chunks={chunks}
              onRemoveDocument={onDocumentRemoved}
            />
          )}
        </div>
      </div>
    </div>
  );
}
