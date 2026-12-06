"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { useChatShell } from "@/components/chat/ChatShell";
import { ChatMessage } from "@/types/chat";
import { Loader2 } from "lucide-react";

export function NewChatView() {
  const {
    activeDocument,
    chunks,
    openDocumentDrawer,
    ensureConversation,
    clearConversation,
    startNewChat,
  } = useChatShell();

  return (
    <ChatContainer
      key="new-chat"
      activeDocument={activeDocument}
      chunks={chunks}
      onOpenDocumentDrawer={openDocumentDrawer}
      conversationId={null}
      initialMessages={[]}
      onEnsureConversation={ensureConversation}
      onClearConversation={() => clearConversation(null)}
      onNewChat={startNewChat}
      isAuthenticated={true}
    />
  );
}

export function ConversationChatView({
  conversationId,
}: {
  conversationId: string;
}) {
  const router = useRouter();
  const {
    activeDocument,
    chunks,
    openDocumentDrawer,
    ensureConversation,
    clearConversation,
    startNewChat,
    syncDocumentFromConversation,
  } = useChatShell();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);

  useEffect(() => {
    let isCancelled = false;

    async function loadConversation() {
      try {
        const res = await fetch(`/api/conversations/${conversationId}`);
        if (!res.ok) {
          if (!isCancelled) {
            router.replace("/chat");
          }
          return;
        }

        const data = await res.json();
        if (!isCancelled && data.success) {
          const formattedMessages: ChatMessage[] = (data.messages ?? []).map(
            (m: ChatMessage) => ({
              ...m,
              createdAt: new Date(m.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            })
          );
          setMessages(formattedMessages);
          await syncDocumentFromConversation(
            data.conversation?.documentId ?? null
          );
        }
      } catch (err) {
        console.error("Failed to load conversation:", err);
      } finally {
        if (!isCancelled) {
          setIsLoadingMessages(false);
        }
      }
    }

    loadConversation();
    return () => {
      isCancelled = true;
    };
  }, [conversationId, router, syncDocumentFromConversation]);

  if (isLoadingMessages) {
    return (
      <div className="h-[calc(100dvh-3rem)] w-full bg-white flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <ChatContainer
      key={conversationId}
      activeDocument={activeDocument}
      chunks={chunks}
      onOpenDocumentDrawer={openDocumentDrawer}
      conversationId={conversationId}
      initialMessages={messages}
      onEnsureConversation={ensureConversation}
      onClearConversation={() => clearConversation(conversationId)}
      onNewChat={startNewChat}
      isAuthenticated={true}
    />
  );
}
