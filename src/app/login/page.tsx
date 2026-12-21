import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUserProfile } from "@/lib/auth";
import { isLocalPreviewMode } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUserProfile();
  if (user) {
    redirect("/admin");
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-peacock-900 px-4 py-12">
      <div className="velvet-pleats pointer-events-none absolute inset-0 opacity-60" />
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-marigold-500/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full bg-rani-600/15 blur-3xl" />
      <div className="relative z-10 w-full max-w-md">
        <Suspense
          fallback={
            <div className="h-96 animate-pulse rounded-3xl bg-white/10" />
          }
        >
          <LoginForm isLocalPreview={isLocalPreviewMode()} />
        </Suspense>
      </div>
    </div>
  );
}
