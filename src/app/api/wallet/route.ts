import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "غير مصرح." }, { status: 401 });

    const [{ data: profile }, { data: transactions }, { data: settings }] = await Promise.all([
      supabase.from("users").select("coins_balance, diamonds_balance").eq("id", user.id).maybeSingle(),
      supabase.from("transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
      supabase.from("app_settings").select("min_withdrawal_diamonds").eq("id", 1).maybeSingle(),
    ]);
    return NextResponse.json({
      coins_balance: profile?.coins_balance ?? 0,
      diamonds_balance: profile?.diamonds_balance ?? 0,
      min_withdrawal_diamonds: settings?.min_withdrawal_diamonds ?? 1000,
      transactions: transactions ?? [],
    });
  } catch {
    return NextResponse.json({ error: "تعذر جلب بيانات المحفظة." }, { status: 500 });
  }
}
