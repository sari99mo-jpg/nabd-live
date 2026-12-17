import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { createRoomSchema, parseJsonBody } from "@/lib/validation/schemas";
import type { MicSlot } from "@/types/database";

export async function GET(request: Request) {
  try {
    const rl = checkRateLimit(`rooms_get:${getClientIdentifier(request)}`, 60, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const { searchParams } = new URL(request.url);
    const filter = searchParams.get("filter") || "all";
    const search = (searchParams.get("q") || "").trim();
    const supabase = await createServerSupabaseClient();
    let query = supabase.from("rooms").select("*, host:users!rooms_host_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified), pk_opponent:users!rooms_pk_opponent_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("status", "live");
    if (filter === "video" || filter === "audio" || filter === "pk") query = query.eq("room_type", filter);
    if (search.length > 0) query = query.ilike("title", `%${search}%`);
    query = filter === "new" ? query.order("created_at", { ascending: false }) : query.order("viewer_count", { ascending: false }).order("created_at", { ascending: false });
    const { data, error } = await query.limit(40);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ rooms: data ?? [] });
  } catch {
    return NextResponse.json({ error: "تعذر جلب قائمة الغرف النشطة." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "يجب تسجيل الدخول لبدء البث المباشر." }, { status: 401 });

    const rl = checkRateLimit(`rooms_post:${getClientIdentifier(request, user.id)}`, 8, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, createRoomSchema);
    if (!parsed.ok) return parsed.response;

    const { data: profile } = await supabase.from("users").select("id, display_name, avatar_url, is_banned, banned_until").eq("id", user.id).maybeSingle();
    if (!profile) return NextResponse.json({ error: "لم يتم العثور على ملف المستخدم." }, { status: 404 });
    const isActivelyBanned = profile.is_banned && (!profile.banned_until || new Date(profile.banned_until).getTime() > Date.now());
    if (isActivelyBanned) return NextResponse.json({ error: "حسابك محظور ولا يمكنك إنشاء غرفة بث." }, { status: 403 });

    await supabase.from("rooms").update({ status: "ended", ended_at: new Date().toISOString() }).eq("host_id", user.id).eq("status", "live");
    const micCount = typeof parsed.data.mic_count === "number" && Number.isFinite(parsed.data.mic_count) && parsed.data.mic_count > 0 ? parsed.data.mic_count : 8;
    const micSlots: MicSlot[] = parsed.data.room_type === "audio"
      ? Array.from({ length: micCount }, (_, index) => ({
          index, user_id: index === 0 ? profile.id : null, display_name: index === 0 ? profile.display_name : null,
          avatar_url: index === 0 ? profile.avatar_url : null, is_muted: false, is_locked: false,
        }))
      : [];

    const { data: createdRoom, error: insertError } = await supabase.from("rooms").insert({
      host_id: user.id, title: parsed.data.title, cover_url: parsed.data.cover_url || profile.avatar_url,
      room_type: parsed.data.room_type, status: "live", livekit_room_name: `room_${user.id.slice(0, 8)}_${Date.now()}`,
      viewer_count: 1, mic_count: micCount, mic_slots: micSlots, mic_requests: [],
      pk_ends_at: parsed.data.room_type === "pk" ? new Date(Date.now() + 5 * 60 * 1000).toISOString() : null,
    }).select("*").single();

    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 400 });
    return NextResponse.json({ room: createdRoom }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "حدث خطأ غير متوقع أثناء إنشاء الغرفة." }, { status: 500 });
  }
}
