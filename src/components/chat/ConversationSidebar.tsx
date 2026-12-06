"use client";

import React from "react";
import { ConversationSummary } from "@/lib/db/conversations";
import { Plus, MessageSquare, Trash2, Loader2, X } from "lucide-react";

interface ConversationSidebarProps {
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  activeDocumentName?: string | null;
  isLoading: boolean;
  deletingId: string | null;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
}

export function ConversationSidebar({
  isDesktopOpen,
  isMobileOpen,
  onCloseMobile,
  conversations,
  activeConversationId,
  activeDocumentName = null,
  isLoading,
  deletingId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
}: ConversationSidebarProps) {
  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-950/20 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`bg-zinc-50 border-r border-zinc-200 grid grid-rows-[auto_1fr] min-h-0 overflow-hidden transition-transform duration-150 ${
          isMobileOpen
            ? "fixed inset-y-0 left-0 z-40 w-60 translate-x-0"
            : "fixed inset-y-0 left-0 z-40 w-60 -translate-x-full"
        } ${
          isDesktopOpen
            ? "lg:static lg:translate-x-0 lg:w-auto"
            : "lg:hidden"
        }`}
      >
        <div className="p-3 flex items-center gap-2 border-b border-zinc-200/70">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-100/60 text-xs font-medium text-zinc-800 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-zinc-600" />
            <span>New chat</span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 lg:hidden cursor-pointer"
            title="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-2.5 py-2 space-y-0.5">
          <div
            className="px-2 py-1.5 text-[11px] font-medium text-zinc-400 truncate"
            title={activeDocumentName || "General"}
          >
            {activeDocumentName ? activeDocumentName : "General"}
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-zinc-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading...</span>
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-2.5 py-3 text-xs text-zinc-400">
              No conversations yet.
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isDeleting = deletingId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
                    isActive
                      ? "bg-zinc-200/80 text-zinc-900 font-medium"
                      : "text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 text-zinc-400" />
                    <span className="truncate" title={conv.title}>
                      {conv.title}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    disabled={isDeleting}
                    className="p-1 rounded text-zinc-400 hover:text-red-600 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity disabled:opacity-50 cursor-pointer"
                    title="Delete chat"
                  >
                    {isDeleting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
