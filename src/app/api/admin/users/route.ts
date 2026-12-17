import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { adminUserPatchSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const q = (new URL(request.url).searchParams.get("q") || "").trim();
    const service = createServiceRoleClient();
    let query = service.from("users").select("*, agency:agencies!users_agency_id_fkey(id, name, code)").order("created_at", { ascending: false }).limit(50);
    if (q) query = query.or(`display_name.ilike.%${q}%,username.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ users: data ?? [] });
  } catch {
    return NextResponse.json({ error: "تعذر جلب قائمة المستخدمين." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const rl = checkRateLimit(`admin_users:${getClientIdentifier(request, auth.admin.id)}`, 40, 60 * 1000);
  if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

  const parsed = await parseJsonBody(request, adminUserPatchSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const service = createServiceRoleClient();
    const d = parsed.data;
    if (d.action === "toggle_verify") {
      const { data, error } = await service.from("users").update({ is_verified: d.is_verified }).eq("id", d.user_id).select("*").single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ user: data });
    }
    if (d.action === "ban") {
      if (d.user_id === auth.admin.id) return NextResponse.json({ error: "لا يمكنك حظر حساب المدير الحالي." }, { status: 400 });
      const banHours = Number(d.ban_hours ?? 0);
      const bannedUntil = banHours > 0 ? new Date(Date.now() + banHours * 60 * 60 * 1000).toISOString() : null;
      const { data, error } = await service.from("users").update({ is_banned: true, ban_reason: d.ban_reason, banned_until: bannedUntil }).eq("id", d.user_id).select("*").single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ user: data });
    }
    if (d.action === "unban") {
      const { data, error } = await service.from("users").update({ is_banned: false, ban_reason: null, banned_until: null }).eq("id", d.user_id).select("*").single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ user: data });
    }
    if (d.action === "set_agency") {
      const { data, error } = await service.from("users").update({ agency_id: d.agency_id }).eq("id", d.user_id).select("*, agency:agencies!users_agency_id_fkey(id, name, code)").single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ user: data });
    }
    const { data, error } = await service.rpc("admin_adjust_balance_atomic", {
      p_admin_id: auth.admin.id, p_target_user_id: d.user_id, p_coins_delta: d.coins_delta, p_diamonds_delta: d.diamonds_delta, p_reason: d.reason,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ balances: data });
  } catch {
    return NextResponse.json({ error: "تعذر تنفيذ العملية على المستخدم." }, { status: 500 });
  }
}
