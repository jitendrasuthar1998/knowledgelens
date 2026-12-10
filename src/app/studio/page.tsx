import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { EmbedStudio } from "@/components/widget/EmbedStudio";

async function AuthenticatedStudio() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return <EmbedStudio user={user} />;
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-xs text-zinc-400">
          Loading Widget Studio...
        </div>
      }
    >
      <AuthenticatedStudio />
    </Suspense>
  );
}

