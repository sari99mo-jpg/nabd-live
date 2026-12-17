import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { parseJsonBody, patchRoomSchema } from "@/lib/validation/schemas";

interface RouteContext { params: Promise<{ id: string }>; }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: room, error } = await supabase.from("rooms").select("*, host:users!rooms_host_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified), pk_opponent:users!rooms_pk_opponent_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("id", id).maybeSingle();
    if (error || !room) return NextResponse.json({ error: "الغرفة غير موجودة." }, { status: 404 });
    return NextResponse.json({ room });
  } catch {
    return NextResponse.json({ error: "تعذر تحميل بيانات الغرفة." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });

    const rl = checkRateLimit(`room_patch:${getClientIdentifier(request, user.id)}`, 30, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, patchRoomSchema);
    if (!parsed.ok) return parsed.response;

    const { data: room } = await supabase.from("rooms").select("id, host_id, status").eq("id", id).maybeSingle();
    if (!room) return NextResponse.json({ error: "الغرفة غير موجودة." }, { status: 404 });

    const service = createServiceRoleClient();
    if (parsed.data.action === "end") {
      const { data: profile } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
      if (room.host_id !== user.id && profile?.role !== "admin") return NextResponse.json({ error: "غير مصرح بإنهاء البث." }, { status: 403 });
      const { data: updated, error: updateError } = await service.from("rooms").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", id).select("*").single();
      if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });
      return NextResponse.json({ room: updated });
    }

    const { data: updated } = await service.from("rooms").update({ viewer_count: parsed.data.viewer_count }).eq("id", id).eq("status", "live").select("viewer_count").single();
    return NextResponse.json({ viewer_count: updated?.viewer_count ?? parsed.data.viewer_count });
  } catch {
    return NextResponse.json({ error: "حدث خطأ أثناء تحديث الغرفة." }, { status: 500 });
  }
}
