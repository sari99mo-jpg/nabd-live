import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { UserProfile } from "@/types/database";
import { ProfileEditor } from "@/components/profile/ProfileEditor";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?redirect=/profile");

  const { data: profile } = await supabase
    .from("users")
    .select("*, agency:agencies!users_agency_id_fkey(id, name, code)")
    .eq("id", user.id)
    .maybeSingle<UserProfile>();

  if (!profile) redirect("/auth");
  return <ProfileEditor initialProfile={profile} />;
}
