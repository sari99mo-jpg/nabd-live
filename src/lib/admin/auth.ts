import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { UserProfile } from "@/types/database";

export type AdminCheckResult = { ok: true; admin: UserProfile } | { ok: false; response: NextResponse };

export async function requireAdmin(): Promise<AdminCheckResult> {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { ok: false, response: NextResponse.json({ error: "يجب تسجيل الدخول أولاً." }, { status: 401 }) };
  const { data: profile } = await supabase.from("users").select("*").eq("id", user.id).maybeSingle<UserProfile>();
  if (!profile || profile.role !== "admin" || profile.is_banned) {
    return { ok: false, response: NextResponse.json({ error: "صلاحيات المدير مطلوبة للوصول إلى هذا المسار." }, { status: 403 }) };
  }
  return { ok: true, admin: profile };
}
