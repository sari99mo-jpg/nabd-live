import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServiceRoleClient } from "@/lib/supabase/server";

export interface DailyGrowthPoint { date: string; label: string; users: number; transactions: number; }

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const service = createServiceRoleClient();
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [usersRes, activeRoomsRes, agenciesRes, reportsRes, giftsRes, settingsRes, recentUsersRes, recentTxRes] = await Promise.all([
      service.from("users").select("coins_balance, diamonds_balance"),
      service.from("rooms").select("*, host:users!rooms_host_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("status", "live").order("viewer_count", { ascending: false }),
      service.from("agencies").select("*").order("created_at", { ascending: false }),
      service.from("reports").select("*, reporter:users!reports_reporter_id_fkey(id, display_name), reported_user:users!reports_reported_user_id_fkey(id, display_name), room:rooms!reports_room_id_fkey(id, title)").order("created_at", { ascending: false }).limit(50),
      service.from("gifts").select("*").order("sort_order", { ascending: true }).order("coins_price", { ascending: true }),
      service.from("app_settings").select("*").eq("id", 1).maybeSingle(),
      service.from("users").select("created_at").gte("created_at", sevenDaysAgo.toISOString()),
      service.from("transactions").select("created_at").gte("created_at", sevenDaysAgo.toISOString()),
    ]);

    const userBalances = (usersRes.data ?? []) as { coins_balance: number; diamonds_balance: number }[];
    const dayBuckets = new Map<string, DailyGrowthPoint>();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, { date: key, label: d.toLocaleDateString("ar-EG", { month: "numeric", day: "numeric" }), users: 0, transactions: 0 });
    }
    for (const row of (recentUsersRes.data ?? []) as { created_at: string }[]) { const b = dayBuckets.get(row.created_at.slice(0, 10)); if (b) b.users += 1; }
    for (const row of (recentTxRes.data ?? []) as { created_at: string }[]) { const b = dayBuckets.get(row.created_at.slice(0, 10)); if (b) b.transactions += 1; }

    return NextResponse.json({
      stats: {
        totalUsers: userBalances.length,
        activeRoomsCount: activeRoomsRes.data?.length ?? 0,
        totalCoins: userBalances.reduce((s, u) => s + Number(u.coins_balance || 0), 0),
        totalDiamonds: userBalances.reduce((s, u) => s + Number(u.diamonds_balance || 0), 0),
      },
      growthChart: Array.from(dayBuckets.values()),
      activeRooms: activeRoomsRes.data ?? [],
      agencies: agenciesRes.data ?? [],
      reports: reportsRes.data ?? [],
      gifts: giftsRes.data ?? [],
      settings: settingsRes.data ?? null,
    });
  } catch {
    return NextResponse.json({ error: "تعذر تحميل بيانات لوحة التحكم." }, { status: 500 });
  }
}
