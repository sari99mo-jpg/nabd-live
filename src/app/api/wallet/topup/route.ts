import { NextResponse } from "next/server";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIdentifier, tooManyRequestsResponse } from "@/lib/security/rateLimit";
import { parseJsonBody, walletTopupSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "يجب تسجيل الدخول لشحن الرصيد." }, { status: 401 });

    const rl = checkRateLimit(`topup:${getClientIdentifier(request, user.id)}`, 10, 60 * 1000);
    if (!rl.allowed) return tooManyRequestsResponse(rl.resetAt);

    const parsed = await parseJsonBody(request, walletTopupSchema);
    if (!parsed.ok) return parsed.response;

    const service = createServiceRoleClient();
    const { data, error } = await service.rpc("wallet_topup_atomic", { p_user_id: user.id, p_coins: parsed.data.coins });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ coins_balance: data });
  } catch {
    return NextResponse.json({ error: "فشل تنفيذ عملية الشحن." }, { status: 500 });
  }
}
