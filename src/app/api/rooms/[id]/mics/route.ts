import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { micActionSchema, parseJsonBody } from "@/lib/validation/schemas";
import type { MicRequest, MicSlot } from "@/types/database";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "يجب تسجيل الدخول للتفاعل مع المايك." }, { status: 401 });

    const rl = checkRateLimit(`mics:${getClientIdentifier(request, user.id)}`, 30, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, micActionSchema);
    if (!parsed.ok) return parsed.response;

    const { data: profile } = await supabase.from("users").select("id, display_name, avatar_url, is_banned").eq("id", user.id).maybeSingle();
    if (!profile || profile.is_banned) return NextResponse.json({ error: "غير مسموح لهذا الحساب باستخدام المايك." }, { status: 403 });

    const service = createServiceRoleClient();
    const { data: room } = await service.from("rooms").select("id, host_id, room_type, status, mic_slots, mic_requests").eq("id", id).maybeSingle();
    if (!room || room.status !== "live" || room.room_type !== "audio") return NextResponse.json({ error: "هذه الغرفة الصوتية غير نشطة." }, { status: 400 });

    const { action, slot_index: slotIndex = -1, target_user_id: targetUserId = "" } = parsed.data;
    let slots = Array.isArray(room.mic_slots) ? ([...room.mic_slots] as MicSlot[]) : [];
    let requests = Array.isArray(room.mic_requests) ? ([...room.mic_requests] as MicRequest[]) : [];
    const isHost = room.host_id === user.id;

    if (action === "request") {
      if (slots.some((s) => s.user_id === user.id)) return NextResponse.json({ error: "أنت بالفعل على أحد مقاعد المايك." }, { status: 400 });
      if (!requests.some((r) => r.user_id === user.id)) requests.push({ user_id: profile.id, display_name: profile.display_name, avatar_url: profile.avatar_url, requested_at: new Date().toISOString() });
    } else if (action === "cancel_request") {
      requests = requests.filter((r) => r.user_id !== user.id);
    } else if (action === "approve") {
      if (!isHost) return NextResponse.json({ error: "فقط مدير الغرفة يوافق." }, { status: 403 });
      const reqItem = requests.find((r) => r.user_id === targetUserId);
      const freeIdx = slots.findIndex((s) => s.user_id === null && !s.is_locked);
      if (!reqItem || freeIdx === -1) return NextResponse.json({ error: "لا يوجد مقعد شاغر أو انتهى الطلب." }, { status: 400 });
      slots[freeIdx] = { ...slots[freeIdx], user_id: reqItem.user_id, display_name: reqItem.display_name, avatar_url: reqItem.avatar_url, is_muted: false };
      requests = requests.filter((r) => r.user_id !== targetUserId);
    } else if (action === "reject") {
      if (!isHost) return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
      requests = requests.filter((r) => r.user_id !== targetUserId);
    } else if (action === "claim_slot") {
      const targetSlot = slots[slotIndex];
      if (!targetSlot || targetSlot.is_locked || targetSlot.user_id !== null) return NextResponse.json({ error: "المقعد غير متاح." }, { status: 400 });
      slots = slots.map((s) => (s.user_id === user.id ? { ...s, user_id: null, display_name: null, avatar_url: null, is_muted: false } : s));
      slots[slotIndex] = { ...targetSlot, user_id: profile.id, display_name: profile.display_name, avatar_url: profile.avatar_url, is_muted: false };
      requests = requests.filter((r) => r.user_id !== user.id);
    } else if (action === "leave") {
      slots = slots.map((s) => (s.user_id === user.id && s.index !== 0 ? { ...s, user_id: null, display_name: null, avatar_url: null, is_muted: false } : s));
    } else if (action === "kick") {
      if (!isHost || slotIndex <= 0 || !slots[slotIndex]) return NextResponse.json({ error: "إجراء غير مسموح." }, { status: 403 });
      slots[slotIndex] = { ...slots[slotIndex], user_id: null, display_name: null, avatar_url: null, is_muted: false };
    } else if (action === "toggle_mute") {
      const slot = slots[slotIndex];
      if (!slot || (!isHost && slot.user_id !== user.id)) return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
      slots[slotIndex] = { ...slot, is_muted: !slot.is_muted };
    } else if (action === "toggle_lock") {
      const slot = slots[slotIndex];
      if (!isHost || slotIndex <= 0 || !slot) return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
      slots[slotIndex] = { ...slot, is_locked: !slot.is_locked, user_id: !slot.is_locked ? null : slot.user_id, display_name: !slot.is_locked ? null : slot.display_name, avatar_url: !slot.is_locked ? null : slot.avatar_url };
    }

    const { data: updated, error: updateError } = await service.from("rooms").update({ mic_slots: slots, mic_requests: requests }).eq("id", id).select("mic_slots, mic_requests").single();
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "تعذر تحديث مقاعد المايك." }, { status: 500 });
  }
}
