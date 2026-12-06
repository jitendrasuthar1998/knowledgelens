import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ChatShell } from "@/components/chat/ChatShell";

async function AuthenticatedChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return <ChatShell initialUser={user}>{children}</ChatShell>;
}

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-[100dvh] bg-white flex items-center justify-center text-xs text-zinc-400">
          Loading workspace...
        </div>
      }
    >
      <AuthenticatedChatLayout>{children}</AuthenticatedChatLayout>
    </Suspense>
  );
}
