"use client";

import React from "react";
import { ConversationSummary } from "@/lib/db/conversations";
import { Plus, MessageSquare, Trash2, Loader2, X } from "lucide-react";

interface ConversationSidebarProps {
  isOpen: boolean;
  onClose: () => void;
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
  isOpen,
  onClose,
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
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/20 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${
          isOpen ? "translate-x-0" : "-translate-x-full lg:hidden"
        } fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-50/95 border-r border-slate-200/80 flex flex-col transition-transform duration-200 lg:translate-x-0`}
      >
        {/* Top New Chat Header */}
        <div className="p-3 border-b border-slate-200/80 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-100/70 text-xs font-medium text-slate-800 shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-blue-600" />
            <span>New chat</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 lg:hidden cursor-pointer"
            title="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate" title={activeDocumentName || "General Chats"}>
            {activeDocumentName ? `Chats · ${activeDocumentName}` : "General Chats"}
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              <span>Loading chats...</span>
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-4 text-xs text-slate-400">
              {activeDocumentName
                ? "No chats for this document yet. Ask a question to start."
                : "No general chats yet. Start a conversation to sync across devices."}
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isDeleting = deletingId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                    isActive
                      ? "bg-blue-50 text-blue-800 font-medium border border-blue-200/80"
                      : "text-slate-700 hover:bg-slate-200/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onClose();
                    }}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <MessageSquare
                      className={`w-3.5 h-3.5 flex-shrink-0 ${
                        isActive ? "text-blue-600" : "text-slate-400"
                      }`}
                    />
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
                    className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity disabled:opacity-50 cursor-pointer"
                    title="Delete chat"
                  >
                    {isDeleting ? (
                      <Loader2 className="w-3 h-3 animate-spin text-rose-600" />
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

