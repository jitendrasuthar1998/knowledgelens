import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ChatShell } from "@/components/chat/ChatShell";
import { WorkspaceShellSkeleton } from "@/components/ui/Skeletons";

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
    <Suspense fallback={<WorkspaceShellSkeleton />}>
      <AuthenticatedChatLayout>{children}</AuthenticatedChatLayout>
    </Suspense>
  );
}
