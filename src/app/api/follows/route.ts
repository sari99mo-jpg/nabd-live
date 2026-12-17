import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { followSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "سجّل دخولك لمتابعة المذيع." }, { status: 401 });

    const rl = checkRateLimit(`follows:${getClientIdentifier(request, user.id)}`, 30, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, followSchema);
    if (!parsed.ok) return parsed.response;
    if (parsed.data.target_user_id === user.id) return NextResponse.json({ error: "لا يمكنك متابعة نفسك." }, { status: 400 });

    const { data: existing } = await supabase.from("follows").select("follower_id").eq("follower_id", user.id).eq("following_id", parsed.data.target_user_id).maybeSingle();
    if (existing) {
      const { error } = await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", parsed.data.target_user_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ following: false });
    }
    const { error } = await supabase.from("follows").insert({ follower_id: user.id, following_id: parsed.data.target_user_id });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ following: true });
  } catch {
    return NextResponse.json({ error: "تعذر تنفيذ طلب المتابعة." }, { status: 500 });
  }
}
