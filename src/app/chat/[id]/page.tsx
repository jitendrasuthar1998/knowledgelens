import { ConversationChatView } from "@/components/chat/ChatViews";

export default async function ChatConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ConversationChatView conversationId={id} />;
}
