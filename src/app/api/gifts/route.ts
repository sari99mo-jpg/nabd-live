import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get("room_id");
    const supabase = await createServerSupabaseClient();
    const { data: gifts, error: giftsError } = await supabase.from("gifts").select("*").eq("is_active", true).order("sort_order", { ascending: true }).order("coins_price", { ascending: true });
    if (giftsError) return NextResponse.json({ error: giftsError.message }, { status: 400 });

    let supporters: unknown[] = [];
    if (roomId) {
      const { data: supportersData } = await supabase
        .from("room_supporters")
        .select("*, supporter:users!room_supporters_user_id_fkey(id, display_name, avatar_url, level, vip_level)")
        .eq("room_id", roomId).order("total_coins", { ascending: false }).limit(5);
      supporters = supportersData ?? [];
    }
    return NextResponse.json({ gifts: gifts ?? [], supporters });
  } catch {
    return NextResponse.json({ error: "تعذر تحميل قائمة الهدايا." }, { status: 500 });
  }
}
