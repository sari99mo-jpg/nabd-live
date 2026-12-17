import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { parseJsonBody, pkActionSchema } from "@/lib/validation/schemas";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "يجب تسجيل الدخول." }, { status: 401 });

    const rl = checkRateLimit(`pk:${getClientIdentifier(request, user.id)}`, 15, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, pkActionSchema);
    if (!parsed.ok) return parsed.response;

    const { data: profile } = await supabase.from("users").select("id, is_banned").eq("id", user.id).maybeSingle();
    if (!profile || profile.is_banned) return NextResponse.json({ error: "الحساب غير مصرح له." }, { status: 403 });

    const service = createServiceRoleClient();
    const { data: room } = await service.from("rooms").select("*").eq("id", id).maybeSingle();
    if (!room || room.status !== "live") return NextResponse.json({ error: "الغرفة غير متاحة." }, { status: 404 });

    const { action, duration_minutes: mins } = parsed.data;
    const durationMins = typeof mins === "number" && Number.isFinite(mins) && mins > 0 ? mins : 5;

    if (action === "join_opponent") {
      if (room.host_id === user.id) return NextResponse.json({ error: "أنت بالفعل المذيع الأساسي." }, { status: 400 });
      if (room.pk_opponent_id && room.pk_opponent_id !== user.id) return NextResponse.json({ error: "يوجد منافس آخر حالياً." }, { status: 409 });
      const { data: updated, error } = await service.from("rooms").update({ room_type: "pk", pk_opponent_id: user.id, pk_host_score: 0, pk_opponent_score: 0, pk_ends_at: new Date(Date.now() + durationMins * 60 * 1000).toISOString() }).eq("id", id).select("*").single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ room: updated });
    }
    if (action === "restart_round") {
      if (room.host_id !== user.id) return NextResponse.json({ error: "فقط المذيع يبدأ جولة جديدة." }, { status: 403 });
      const { data: updated, error } = await service.from("rooms").update({ pk_host_score: 0, pk_opponent_score: 0, pk_ends_at: new Date(Date.now() + durationMins * 60 * 1000).toISOString() }).eq("id", id).select("*").single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ room: updated });
    }
    if (room.pk_opponent_id !== user.id && room.host_id !== user.id) return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
    const { data: updated, error } = await service.from("rooms").update({ pk_opponent_id: null, pk_ends_at: null }).eq("id", id).select("*").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ room: updated });
  } catch {
    return NextResponse.json({ error: "تعذر تحديث تحدي PK." }, { status: 500 });
  }
}
