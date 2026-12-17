import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { createMessageSchema, parseJsonBody } from "@/lib/validation/schemas";

interface RouteContext { params: Promise<{ id: string }>; }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.from("messages").select("*, sender:users!messages_user_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("room_id", id).order("created_at", { ascending: false }).limit(50);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ messages: [...(data ?? [])].reverse() });
  } catch {
    return NextResponse.json({ error: "تعذر جلب رسائل الغرفة." }, { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "يجب تسجيل الدخول للمشاركة في الدردشة." }, { status: 401 });

    const rl = checkRateLimit(`msg:${getClientIdentifier(request, user.id)}`, 30, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, createMessageSchema);
    if (!parsed.ok) return parsed.response;

    const { data: profile } = await supabase.from("users").select("id, is_banned").eq("id", user.id).maybeSingle();
    if (!profile || profile.is_banned) return NextResponse.json({ error: "حسابك محظور من إرسال الرسائل." }, { status: 403 });

    const { data: inserted, error } = await supabase.from("messages").insert({
      room_id: id, user_id: user.id, content: parsed.data.content, message_type: parsed.data.message_type,
    }).select("*, sender:users!messages_user_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ message: inserted }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذر إرسال الرسالة." }, { status: 500 });
  }
}
