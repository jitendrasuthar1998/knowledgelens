"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { ConversationSidebar } from "@/components/chat/ConversationSidebar";
import { DocumentDrawer } from "@/components/documents/DocumentDrawer";
import { LandingPage } from "@/components/landing/LandingPage";
import { ChatMessage } from "@/types/chat";
import { ConversationSummary } from "@/lib/db/conversations";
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
  LogIn,
  PanelLeft,
} from "lucide-react";

interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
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

  // Cross-device conversation state
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [loadedMessages, setLoadedMessages] = useState<ChatMessage[]>([]);
  const [chatSessionKey, setChatSessionKey] = useState("new");
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  const [deletingConversationId, setDeletingConversationId] = useState<
    string | null
  >(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadSessionAndData() {
      try {
        const authRes = await fetch("/api/auth/me");
        const authData = await authRes.json();

        if (isCancelled) return;

        if (!authRes.ok || !authData.user) {
          setUser(null);
          setDocuments([]);
          setConversations([]);
          setIsLoadingDocuments(false);
          setIsLoadingAuth(false);
          return;
        }

        setUser(authData.user);
        setIsLoadingAuth(false);
        setIsLoadingConversations(true);

        const [docsRes, convsRes] = await Promise.all([
          fetch("/api/documents"),
          fetch("/api/conversations"),
        ]);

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
        console.error("Failed to load session/data:", err);
      } finally {
        if (!isCancelled) {
          setIsLoadingAuth(false);
          setIsLoadingDocuments(false);
          setIsLoadingConversations(false);
        }
      }
    }

    loadSessionAndData();
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setDocuments([]);
      setConversations([]);
      setActiveConversationId(null);
      setLoadedMessages([]);
      setChatSessionKey("new");
      setActiveDocument(null);
      setChunks([]);
      setIsDrawerOpen(false);
      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setLoadedMessages([]);
    setChatSessionKey(`new-${Date.now()}`);
  };

  const handleEnsureConversation = async (
    firstUserPrompt: string
  ): Promise<string | null> => {
    if (!user) return null;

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
        setActiveConversationId(data.conversation.id);
        return data.conversation.id;
      }
    } catch (err) {
      console.error("Failed to create conversation:", err);
    }
    return null;
  };

  const loadConversationById = async (id: string) => {
    try {
      const res = await fetch(`/api/conversations/${id}`);
      const data = await res.json();
      if (!res.ok || !data.success) return null;

      const formattedMessages: ChatMessage[] = (data.messages ?? []).map(
        (m: ChatMessage) => ({
          ...m,
          createdAt: new Date(m.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        })
      );

      setActiveConversationId(id);
      setLoadedMessages(formattedMessages);
      setChatSessionKey(id);
      return data.conversation as ConversationSummary;
    } catch (err) {
      console.error("Failed to load conversation:", err);
      return null;
    }
  };

  const loadDocumentById = async (documentId: string) => {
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

  const handleSelectConversation = async (id: string) => {
    if (id === activeConversationId) return;
    const conv = await loadConversationById(id);
    if (!conv) return;

    if (conv.documentId) {
      await loadDocumentById(conv.documentId);
    } else if (activeDocument) {
      setActiveDocument(null);
      setChunks([]);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    setDeletingConversationId(id);
    try {
      const res = await fetch(`/api/conversations/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== id));
        if (activeConversationId === id) {
          handleNewChat();
        }
      }
    } catch (err) {
      console.error("Failed to delete conversation:", err);
    } finally {
      setDeletingConversationId(null);
    }
  };

  const handleClearActiveConversation = async () => {
    if (activeConversationId) {
      await handleDeleteConversation(activeConversationId);
    } else {
      handleNewChat();
    }
  };

  const handleDocumentLoaded = (data: DocumentUploadResponse) => {
    setDocumentError(null);
    setActiveDocument(data.document);
    setChunks(data.chunks);
    setDocuments((prev) => [
      data.document,
      ...prev.filter((d) => d.id !== data.document.id),
    ]);
    handleNewChat();
  };

  const handleSelectDocument = async (documentId: string) => {
    await loadDocumentById(documentId);

    const targetDocId = documentId || null;
    const latestForDoc = conversations.find(
      (c) => c.documentId === targetDocId
    );
    if (latestForDoc) {
      await loadConversationById(latestForDoc.id);
    } else {
      handleNewChat();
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

  if (isLoadingAuth) {
    return (
      <div className="h-[100dvh] bg-white flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  return (
    <div className="h-[100dvh] overflow-hidden bg-white text-zinc-900 flex flex-col">
      {/* Top Navigation */}
      <nav className="h-12 border-b border-zinc-200 bg-white px-4 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 flex-shrink-0">
          {user && (
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 lg:hidden cursor-pointer"
              title="Toggle chat history"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center text-white text-[11px] font-semibold tracking-tight">
              KL
            </div>
            <span className="font-semibold text-sm tracking-tight text-zinc-900">
              KnowledgeLens
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          {user && (
            <>
              {documents.length > 0 && (
                <div className="relative hidden md:flex items-center">
                  <select
                    aria-label="Active document"
                    value={activeDocument?.id ?? ""}
                    disabled={selectingDocumentId !== null}
                    onChange={(e) => handleSelectDocument(e.target.value)}
                    className="appearance-none pl-3 pr-7 py-1 rounded-lg text-xs font-medium bg-zinc-50 border border-zinc-200 text-zinc-700 hover:border-zinc-300 focus:outline-none focus:border-zinc-400 max-w-[200px] truncate cursor-pointer disabled:opacity-60"
                  >
                    <option value="">General chat</option>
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
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeDocument
                    ? "bg-zinc-900 text-white hover:bg-zinc-800"
                    : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200/80"
                }`}
              >
                {activeDocument ? (
                  <>
                    <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="max-w-[96px] sm:max-w-[140px] truncate">
                      {activeDocument.name}
                    </span>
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
            </>
          )}

          {!isLoadingAuth &&
            (user ? (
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
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in</span>
                </Link>
                <Link
                  href="/signup"
                  className="px-3 py-1 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white transition-colors"
                >
                  Sign up
                </Link>
              </div>
            ))}
        </div>
      </nav>

      {/* Main Workspace: Sidebar (when logged in) + Chat View */}
      <div className="flex-1 flex overflow-hidden">
        {user && (
          <ConversationSidebar
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            conversations={visibleConversations}
            activeConversationId={activeConversationId}
            activeDocumentName={activeDocument?.name ?? null}
            isLoading={isLoadingConversations}
            deletingId={deletingConversationId}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onDeleteConversation={handleDeleteConversation}
          />
        )}

        <main className="flex-1 flex flex-col overflow-hidden">
          <ChatContainer
            key={chatSessionKey}
            activeDocument={activeDocument}
            chunks={chunks}
            onOpenDocumentDrawer={() =>
              user ? setIsDrawerOpen(true) : router.push("/login")
            }
            conversationId={activeConversationId}
            initialMessages={loadedMessages}
            onEnsureConversation={handleEnsureConversation}
            onClearConversation={handleClearActiveConversation}
            isAuthenticated={!!user}
          />
        </main>
      </div>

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
