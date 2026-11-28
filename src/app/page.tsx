"use client";

import React, { useState, useEffect } from "react";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { DocumentDrawer } from "@/components/documents/DocumentDrawer";
import {
  DocumentMetadata,
  DocumentChunk,
  DocumentUploadResponse,
} from "@/types/document";
import { BookOpen, FileText, Upload, ChevronDown, Loader2 } from "lucide-react";

export default function Home() {
  const [documents, setDocuments] = useState<DocumentMetadata[]>([]);
  const [activeDocument, setActiveDocument] = useState<DocumentMetadata | null>(
    null
  );
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [selectingDocumentId, setSelectingDocumentId] = useState<string | null>(
    null
  );
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(
    null
  );
  const [documentError, setDocumentError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadDocuments() {
      try {
        const res = await fetch("/api/documents");
        const data = await res.json();
        if (!isCancelled && res.ok && data.success && Array.isArray(data.documents)) {
          setDocuments(data.documents);
        }
      } catch (err) {
        console.error("Failed to fetch documents:", err);
      } finally {
        if (!isCancelled) {
          setIsLoadingDocuments(false);
        }
      }
    }

    loadDocuments();
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleDocumentLoaded = (data: DocumentUploadResponse) => {
    setDocumentError(null);
    setActiveDocument(data.document);
    setChunks(data.chunks);
    setDocuments((prev) => [
      data.document,
      ...prev.filter((d) => d.id !== data.document.id),
    ]);
  };

    const handleSelectDocument = async (documentId: string) => {
      if (!documentId) {
        setActiveDocument(null);
        setChunks([]);
        setDocumentError(null);
        return;
      }

      if (documentId === activeDocument?.id && chunks.length > 0) {
        return;
      }

      setDocumentError(null);
      setSelectingDocumentId(documentId);
      try {
        const res = await fetch(`/api/documents/${documentId}`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Failed to load document.");
        }
        setActiveDocument(data.document);
        setChunks(data.chunks ?? []);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to switch document.";
        setDocumentError(msg);
      } finally {
        setSelectingDocumentId(null);
      }
    };

    const handleDeleteDocument = async (documentId: string) => {
      setDocumentError(null);
      setDeletingDocumentId(documentId);
      try {
        const res = await fetch(`/api/documents/${documentId}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Failed to delete document.");
        }

        setDocuments((prev) => prev.filter((d) => d.id !== documentId));
        if (activeDocument?.id === documentId) {
          setActiveDocument(null);
          setChunks([]);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to delete document.";
        setDocumentError(msg);
      } finally {
        setDeletingDocumentId(null);
      }
    };

    const handleDocumentDeselected = () => {
      setActiveDocument(null);
      setChunks([]);
    };

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        {/* Top Navigation */}
            <nav className="h-14 border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-shrink-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-sm tracking-tight text-white">
                    Knowledge<span className="text-cyan-400">Lens</span>
                  </span>
                </div>
              </div>

        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Quick Document Switcher */}
          {documents.length > 0 && (
            <div className="relative hidden md:flex items-center">
              <select
                aria-label="Active RAG document"
                value={activeDocument?.id ?? ""}
                disabled={selectingDocumentId !== null}
                onChange={(e) => handleSelectDocument(e.target.value)}
                className="appearance-none pl-3 pr-8 py-1.5 rounded-xl text-xs font-medium bg-slate-900/90 border border-slate-800 text-slate-200 hover:border-slate-700 focus:outline-none focus:border-cyan-500/50 max-w-[220px] truncate cursor-pointer disabled:opacity-60"
              >
                <option value="">General Chat (No Doc)</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({doc.chunkCount} chunks)
                  </option>
                ))}
              </select>
              {selectingDocumentId ? (
                <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin absolute right-2.5 pointer-events-none" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
              )}
            </div>
                  )}

                  {/* Document Drawer Button */}
                  <button
                    onClick={() => setIsDrawerOpen(true)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${activeDocument
                        ? "bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 shadow-sm shadow-cyan-500/10 hover:bg-cyan-900/40"
                        : "bg-slate-900/80 border border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                      }`}
                  >
                    {activeDocument ? (
                      <>
                        <FileText className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                        <span className="max-w-[130px] truncate">
                          {activeDocument.name}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-semibold">
                          {chunks.length} chunks
                        </span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5 text-indigo-400" />
                        <span>
                          {documents.length > 0
                            ? `Documents (${documents.length})`
                            : "Upload PDF"}
                        </span>
                      </>
                    )}
                  </button>

                  <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 font-mono px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 flex-shrink-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>RAG Ready</span>
                  </div>
              </div>
            </nav>

            {/* Main Chat View */}
            <main className="flex-1 flex flex-col overflow-hidden">
              <ChatContainer
                activeDocument={activeDocument}
                chunks={chunks}
                onOpenDocumentDrawer={() => setIsDrawerOpen(true)}
              />
            </main>

            {/* Slide-over Document Management & Chunk Inspector Drawer */}
            <DocumentDrawer
              isOpen={isDrawerOpen}
              onClose={() => setIsDrawerOpen(false)}
              document={activeDocument}
              documents={documents}
              chunks={chunks}
              isLoadingDocuments={isLoadingDocuments}
              selectingDocumentId={selectingDocumentId}
              deletingDocumentId={deletingDocumentId}
              errorMessage={documentError}
              onDocumentLoaded={handleDocumentLoaded}
              onSelectDocument={handleSelectDocument}
              onDeleteDocument={handleDeleteDocument}
              onDocumentRemoved={handleDocumentDeselected}
            />
          </div>
          );
}
