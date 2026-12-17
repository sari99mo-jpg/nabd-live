import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { parseJsonBody, walletWithdrawSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });

    const rl = checkRateLimit(`withdraw:${getClientIdentifier(request, user.id)}`, 10, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, walletWithdrawSchema);
    if (!parsed.ok) return parsed.response;

    const service = createServiceRoleClient();
    const { data, error } = await service.rpc("wallet_withdraw_atomic", {
      p_user_id: user.id, p_diamonds: parsed.data.diamonds, p_mode: parsed.data.mode, p_payout_details: parsed.data.payout_details,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ result: data });
  } catch {
    return NextResponse.json({ error: "تعذر تنفيذ طلب التحويل أو السحب." }, { status: 500 });
  }
}
