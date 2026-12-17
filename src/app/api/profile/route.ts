import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { parseJsonBody, profileUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "يجب تسجيل الدخول لتعديل الملف الشخصي." }, { status: 401 });

    const rl = checkRateLimit(`profile:${getClientIdentifier(request, user.id)}`, 15, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, profileUpdateSchema);
    if (!parsed.ok) return parsed.response;

    const updatePayload: { display_name: string; bio?: string; avatar_url: string | null; username?: string } = {
      display_name: parsed.data.display_name,
      ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
      avatar_url: parsed.data.avatar_url || null,
    };
    if (parsed.data.username) updatePayload.username = parsed.data.username;

    const { data: updatedProfile, error: updateError } = await supabase.from("users").update(updatePayload).eq("id", user.id).select("*").single();
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });
    return NextResponse.json({ profile: updatedProfile });
  } catch {
    return NextResponse.json({ error: "حدث خطأ غير متوقع أثناء تحديث البيانات." }, { status: 500 });
  }
}
