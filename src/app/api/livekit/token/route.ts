import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { livekitTokenSchema, parseJsonBody } from "@/lib/validation/schemas";
import type { MicSlot } from "@/types/database";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;
    if (!apiKey || !apiSecret || !livekitUrl) return NextResponse.json({ error: "إعدادات خادم LiveKit غير مكتملة." }, { status: 500 });

    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "يجب تسجيل الدخول للانضمام إلى البث المباشر." }, { status: 401 });

    const rl = checkRateLimit(`lk:${getClientIdentifier(request, user.id)}`, 25, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, livekitTokenSchema);
    if (!parsed.ok) return parsed.response;

    const { data: profile } = await supabase.from("users").select("id, display_name, avatar_url, is_banned, banned_until, ban_reason").eq("id", user.id).maybeSingle();
    if (!profile) return NextResponse.json({ error: "حساب المستخدم غير موجود." }, { status: 404 });

    const isActivelyBanned = profile.is_banned && (!profile.banned_until || new Date(profile.banned_until).getTime() > Date.now());
    if (isActivelyBanned) return NextResponse.json({ error: `حسابك محظور (${profile.ban_reason || "مخالفة القوانين"}).` }, { status: 403 });

    const { data: room } = await supabase.from("rooms").select("id, host_id, room_type, status, livekit_room_name, mic_slots, pk_opponent_id").eq("id", parsed.data.room_id).maybeSingle();
    if (!room || room.status !== "live") return NextResponse.json({ error: "هذه الغرفة منتهية أو غير متاحة." }, { status: 404 });

    const isHost = room.host_id === user.id;
    const isPkOpponent = room.room_type === "pk" && room.pk_opponent_id === user.id;
    const micSlots = Array.isArray(room.mic_slots) ? (room.mic_slots as MicSlot[]) : [];
    const isAudioSpeaker = room.room_type === "audio" && micSlots.some((slot) => slot.user_id === user.id);
    const canPublish = isHost || isPkOpponent || isAudioSpeaker;

    const accessToken = new AccessToken(apiKey, apiSecret, {
      identity: user.id, name: profile.display_name, metadata: JSON.stringify({ avatar_url: profile.avatar_url, is_host: isHost }), ttl: "2h",
    });
    accessToken.addGrant({ roomJoin: true, room: room.livekit_room_name, canPublish, canSubscribe: true, canPublishData: true });
    return NextResponse.json({ token: await accessToken.toJwt(), serverUrl: livekitUrl, canPublish });
  } catch {
    return NextResponse.json({ error: "تعذر توليد تصريح البث المباشر." }, { status: 500 });
  }
}
