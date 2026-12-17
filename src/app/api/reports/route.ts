import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { createReportSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "يجب تسجيل الدخول لإرسال بلاغ." }, { status: 401 });

    const rl = checkRateLimit(`reports:${getClientIdentifier(request, user.id)}`, 5, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, createReportSchema);
    if (!parsed.ok) return parsed.response;

    const { data, error } = await supabase.from("reports").insert({
      reporter_id: user.id, reported_user_id: parsed.data.reported_user_id ?? null,
      room_id: parsed.data.room_id ?? null, reason: parsed.data.reason, details: parsed.data.details,
    }).select("*").single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ report: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذر إرسال البلاغ." }, { status: 500 });
  }
}
