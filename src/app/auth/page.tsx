import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AuthForm } from "@/components/auth/AuthForm";

export const dynamic = "force-dynamic";

export default async function AuthPage() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) redirect("/profile");
  } catch {}

  return (
    <div className="flex min-h-[calc(100dvh-10rem)] items-center justify-center py-6">
      <Suspense fallback={<div className="h-96 w-full max-w-md animate-pulse rounded-3xl bg-[#121423]" />}>
        <AuthForm />
      </Suspense>
    </div>
  );
}
