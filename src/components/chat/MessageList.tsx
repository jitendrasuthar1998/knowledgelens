"use client";

import React from "react";
import { ChatMessage } from "@/types/chat";
import { ParsedCitation } from "@/lib/ai/rag";
import { MessageBubble } from "./MessageBubble";

interface MessageListProps {
  messages: ChatMessage[];
  onCitationClick: (citation: ParsedCitation) => void;
}

/**
 * Memoized list of committed historical messages.
 * Skips execution completely while active streaming is updating at 60fps.
 */
export const MessageList = React.memo(function MessageList({
  messages,
  onCitationClick,
}: MessageListProps) {
  return (
    <>
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          message={message}
          onCitationClick={onCitationClick}
        />
      ))}
    </>
  );
});

