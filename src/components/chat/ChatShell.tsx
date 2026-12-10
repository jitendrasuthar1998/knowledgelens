"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ConversationSidebar } from "@/components/chat/ConversationSidebar";
import { DocumentDrawer } from "@/components/documents/DocumentDrawer";
import { EmbedSettingsModal } from "@/components/widget/EmbedSettingsModal";
import { ConversationSummary } from "@/lib/db/conversations";
import { SessionUser } from "@/lib/auth/session";
import {
  DocumentMetadata,
  DocumentChunk,
  DocumentUploadResponse,
} from "@/types/document";
import {
  FileText,
  Upload,
  ChevronDown,
  Loader2,
  LogOut,
  User as UserIcon,
  PanelLeft,
  Code2,
} from "lucide-react";

interface ChatShellContextValue {
  user: SessionUser;
  activeDocument: DocumentMetadata | null;
  chunks: DocumentChunk[];
  openDocumentDrawer: () => void;
  ensureConversation: (firstUserPrompt: string) => Promise<string | null>;
  clearConversation: (conversationId: string | null) => Promise<void>;
  startNewChat: () => void;
  syncDocumentFromConversation: (documentId: string | null) => Promise<void>;
}

const ChatShellContext = createContext<ChatShellContextValue | null>(null);

export function useChatShell(): ChatShellContextValue {
  const ctx = useContext(ChatShellContext);
  if (!ctx) {
    throw new Error("useChatShell must be used inside ChatShell.");
  }
  return ctx;
}

interface ChatShellProps {
  initialUser: SessionUser;
  children: React.ReactNode;
}

export function ChatShell({ initialUser, children }: ChatShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const demoDocId = searchParams.get("demo");

  const [user] = useState<SessionUser>(initialUser);
  const [documents, setDocuments] = useState<DocumentMetadata[]>([]);
  const [activeDocument, setActiveDocument] = useState<DocumentMetadata | null>(
    null
  );
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isEmbedModalOpen, setIsEmbedModalOpen] = useState(false);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [selectingDocumentId, setSelectingDocumentId] = useState<string | null>(
    null
  );
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(
    null
  );
  const [documentError, setDocumentError] = useState<string | null>(null);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [deletingConversationId, setDeletingConversationId] = useState<
    string | null
  >(null);

  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Derive active conversation ID directly from URL (/chat/[id])
  const activeConversationId = pathname?.startsWith("/chat/")
    ? pathname.slice("/chat/".length).split("/")[0] || null
    : null;

  const handleToggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setIsDesktopSidebarOpen((prev) => !prev);
    } else {
      setIsMobileSidebarOpen((prev) => !prev);
    }
  };

  const initialConversationIdRef = useRef(activeConversationId);

  // Load documents & conversations ONCE for the entire /chat layout
  useEffect(() => {
    let isCancelled = false;

    async function loadShellData() {
      try {
        const [docsRes, convsRes] = await Promise.all([
          fetch("/api/documents"),
          fetch("/api/conversations"),
        ]);

        if (docsRes.status === 401 || convsRes.status === 401) {
          if (!isCancelled) router.push("/login");
          return;
        }

        const [docsData, convsData] = await Promise.all([
          docsRes.json(),
          convsRes.json(),
        ]);

        if (
          !isCancelled &&
          docsRes.ok &&
          docsData.success &&
          Array.isArray(docsData.documents)
        ) {
          setDocuments(docsData.documents);

          if (demoDocId) {
            const docRes = await fetch(`/api/documents/${demoDocId}`);
            if (!isCancelled && docRes.ok) {
              const docData = await docRes.json();
              if (docData.success) {
                setActiveDocument(docData.document);
                setChunks(docData.chunks ?? []);
                if (typeof window !== "undefined") {
                  window.history.replaceState(null, "", "/chat");
                }
              }
            }
          } else if (!initialConversationIdRef.current && docsData.documents.length > 0) {
            const firstDocId = docsData.documents[0].id;
            const docRes = await fetch(`/api/documents/${firstDocId}`);
            if (!isCancelled && docRes.ok) {
              const docData = await docRes.json();
              if (docData.success) {
                setActiveDocument(docData.document);
                setChunks(docData.chunks ?? []);
              }
            }
          }
        }

        if (
          !isCancelled &&
          convsRes.ok &&
          convsData.success &&
          Array.isArray(convsData.conversations)
        ) {
          setConversations(convsData.conversations);
        }
      } catch (err) {
        console.error("Failed to load shell data:", err);
      } finally {
        if (!isCancelled) {
          setIsLoadingDocuments(false);
          setIsLoadingConversations(false);
        }
      }
    }

    loadShellData();
    return () => {
      isCancelled = true;
    };
  }, [router, demoDocId]);

  const loadDocumentById = useCallback(
    async (documentId: string) => {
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
    },
    [activeDocument?.id, chunks.length]
  );

  const syncDocumentFromConversation = useCallback(
    async (documentId: string | null) => {
      if (documentId) {
        await loadDocumentById(documentId);
      } else {
        setActiveDocument(null);
        setChunks([]);
      }
    },
    [loadDocumentById]
  );

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const startNewChat = useCallback(() => {
    router.push("/chat");
  }, [router]);

  const isDemoMode = user.email === "demo@knowledgelens.app";

  const ensureConversation = useCallback(
    async (firstUserPrompt: string): Promise<string | null> => {
      if (isDemoMode) return null;
      try {
        const res = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: firstUserPrompt.slice(0, 60),
            documentId: activeDocument?.id ?? null,
          }),
        });
        const data = await res.json();
        if (res.ok && data.success && data.conversation) {
          setConversations((prev) => [data.conversation, ...prev]);
          if (typeof window !== "undefined") {
            window.history.replaceState(
              null,
              "",
              `/chat/${data.conversation.id}`
            );
          }
          return data.conversation.id;
        }
      } catch (err) {
        console.error("Failed to create conversation:", err);
      }
      return null;
    },
    [activeDocument, isDemoMode]
  );

  const handleSelectConversation = (id: string) => {
    if (id === activeConversationId) return;
    router.push(`/chat/${id}`);
  };

  const handleDeleteConversation = useCallback(
    async (id: string) => {
      setDeletingConversationId(id);
      try {
        const res = await fetch(`/api/conversations/${id}`, {
          method: "DELETE",
        });
        if (res.ok) {
          setConversations((prev) => prev.filter((c) => c.id !== id));
          if (activeConversationId === id) {
            router.push("/chat");
          }
        }
      } catch (err) {
        console.error("Failed to delete conversation:", err);
      } finally {
        setDeletingConversationId(null);
      }
    },
    [activeConversationId, router]
  );

  const clearConversation = useCallback(
    async (conversationId: string | null) => {
      if (conversationId) {
        await handleDeleteConversation(conversationId);
      } else {
        router.push("/chat");
      }
    },
    [handleDeleteConversation, router]
  );

  const handleDocumentLoaded = (data: DocumentUploadResponse) => {
    setDocumentError(null);
    setActiveDocument(data.document);
    setChunks(data.chunks);
    setDocuments((prev) => [
      data.document,
      ...prev.filter((d) => d.id !== data.document.id),
    ]);
    router.push("/chat");
  };

  const handleSelectDocument = async (documentId: string) => {
    await loadDocumentById(documentId);

    const targetDocId = documentId || null;
    const latestForDoc = conversations.find(
      (c) => c.documentId === targetDocId
    );
    if (latestForDoc) {
      router.push(`/chat/${latestForDoc.id}`);
    } else {
      router.push("/chat");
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
    handleSelectDocument("");
  };

  const visibleConversations = conversations.filter((c) =>
    activeDocument ? c.documentId === activeDocument.id : c.documentId === null
  );

  const contextValue: ChatShellContextValue = {
    user,
    activeDocument,
    chunks,
    openDocumentDrawer: () => setIsDrawerOpen(true),
    ensureConversation,
    clearConversation,
    startNewChat,
    syncDocumentFromConversation,
  };

  return (
    <ChatShellContext.Provider value={contextValue}>
      <div className="h-[100dvh] overflow-hidden bg-white text-zinc-900 grid grid-rows-[3rem_1fr]">
        {/* Persistent Top Navigation */}
        <nav className="border-b border-zinc-200 bg-white px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 min-w-0 z-30">
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleToggleSidebar}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              title="Toggle chat history"
              aria-label="Toggle chat history"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center text-white text-[11px] font-semibold tracking-tight">
                KL
              </div>
              <span className="hidden sm:inline font-semibold text-sm tracking-tight text-zinc-900">
                KnowledgeLens
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            {documents.length > 0 && (
              <div className="relative hidden md:flex items-center">
                <select
                  aria-label="Active document"
                  value={activeDocument?.id ?? ""}
                  disabled={selectingDocumentId !== null}
                  onChange={(e) => handleSelectDocument(e.target.value)}
                  className="appearance-none pl-3 pr-7 py-1 rounded-lg text-xs font-medium bg-zinc-50 border border-zinc-200 text-zinc-700 hover:border-zinc-300 focus:outline-none focus:border-zinc-400 max-w-[200px] truncate cursor-pointer disabled:opacity-60"
                >
                  {!activeDocument && (
                    <option value="" disabled>
                      Select a PDF...
                    </option>
                  )}
                  {documents.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name}
                    </option>
                  ))}
                </select>
                {selectingDocumentId ? (
                  <Loader2 className="w-3.5 h-3.5 text-zinc-500 animate-spin absolute right-2 pointer-events-none" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2 pointer-events-none" />
                )}
              </div>
            )}

            <button
              onClick={() => setIsDrawerOpen(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer min-w-0 max-w-[160px] sm:max-w-[200px] ${
                activeDocument
                  ? "bg-zinc-900 text-white hover:bg-zinc-800"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200/80"
              }`}
              title={activeDocument?.name || "Manage documents"}
            >
              {activeDocument ? (
                <>
                  <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{activeDocument.name}</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {documents.length > 0
                      ? `Documents (${documents.length})`
                      : "Upload PDF"}
                  </span>
                </>
              )}
            </button>

            <button
              onClick={() => setIsEmbedModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-100 text-zinc-700 hover:bg-zinc-200/80 transition-colors cursor-pointer"
              title="Embed widget on your website"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Embed</span>
            </button>

            <div className="flex items-center gap-1.5 pl-1 border-l border-zinc-200">
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-600 px-2 py-1 max-w-[120px] truncate"
                title={user.email}
              >
                <UserIcon className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                <span className="truncate">{user.name}</span>
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Persistent Workspace Grid */}
        <div
          className={`grid min-h-0 overflow-hidden ${
            isDesktopSidebarOpen
              ? "grid-cols-1 lg:grid-cols-[240px_1fr]"
              : "grid-cols-1"
          }`}
        >
          <ConversationSidebar
            isDesktopOpen={isDesktopSidebarOpen}
            isMobileOpen={isMobileSidebarOpen}
            onCloseMobile={() => setIsMobileSidebarOpen(false)}
            conversations={visibleConversations}
            activeConversationId={activeConversationId}
            activeDocumentName={activeDocument?.name ?? null}
            isLoading={isLoadingConversations}
            deletingId={deletingConversationId}
            onNewChat={startNewChat}
            onSelectConversation={handleSelectConversation}
            onDeleteConversation={handleDeleteConversation}
          />

          <main className="min-w-0 min-h-0 overflow-hidden">{children}</main>
        </div>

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
          isDemoMode={isDemoMode}
          onDocumentLoaded={handleDocumentLoaded}
          onSelectDocument={handleSelectDocument}
          onDeleteDocument={handleDeleteDocument}
          onDocumentRemoved={handleDocumentDeselected}
        />

        <EmbedSettingsModal
          isOpen={isEmbedModalOpen}
          onClose={() => setIsEmbedModalOpen(false)}
          isDemoMode={isDemoMode}
        />
      </div>
    </ChatShellContext.Provider>
  );
}
