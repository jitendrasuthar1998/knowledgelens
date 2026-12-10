import { Suspense } from "react";
import { EmbedChatWidget } from "@/components/widget/EmbedChatWidget";

async function EmbedBotContent({
  params,
}: {
  params: Promise<{ botKey: string }>;
}) {
  const { botKey } = await params;
  return <EmbedChatWidget botKey={botKey} />;
}

export default function EmbedBotPage({
  params,
}: {
  params: Promise<{ botKey: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-dvh flex items-center justify-center bg-white text-xs text-zinc-400">
          Loading assistant...
        </div>
      }
    >
      <EmbedBotContent params={params} />
    </Suspense>
  );
}
