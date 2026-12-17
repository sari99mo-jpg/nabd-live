import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { parseJsonBody, sendGiftSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "يجب تسجيل الدخول لإرسال الهدايا." }, { status: 401 });

    const rl = checkRateLimit(`gift_send:${getClientIdentifier(request, user.id)}`, 30, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, sendGiftSchema);
    if (!parsed.ok) return parsed.response;

    const service = createServiceRoleClient();
    const { data, error } = await service.rpc("send_gift_atomic", {
      p_sender_id: user.id, p_receiver_id: parsed.data.receiver_id, p_room_id: parsed.data.room_id,
      p_gift_id: parsed.data.gift_id, p_quantity: parsed.data.quantity,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ result: data });
  } catch {
    return NextResponse.json({ error: "حدث خطأ غير متوقع أثناء إرسال الهدية." }, { status: 500 });
  }
}
