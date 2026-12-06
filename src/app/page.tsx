import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { LandingPage } from "@/components/landing/LandingPage";

async function HomeAuthRedirect() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/chat");
  }

  return <LandingPage />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<LandingPage />}>
      <HomeAuthRedirect />
    </Suspense>
  );
}
