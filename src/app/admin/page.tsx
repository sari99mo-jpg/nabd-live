import { redirect } from "next/navigation";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import type { Agency, AppSettings, Gift, Room, UserProfile } from "@/types/database";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?redirect=/admin");

  const { data: currentProfile } = await supabase.from("users").select("role, is_banned").eq("id", user.id).maybeSingle();
  if (!currentProfile || currentProfile.role !== "admin" || currentProfile.is_banned) redirect("/");

  const service = createServiceRoleClient();
  const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [usersRes, activeRoomsRes, agenciesRes, reportsRes, giftsRes, settingsRes, recentUsersRes, recentTxRes, allBalancesRes] = await Promise.all([
    service.from("users").select("*, agency:agencies!users_agency_id_fkey(id, name, code)").order("created_at", { ascending: false }).limit(50),
    service.from("rooms").select("*, host:users!rooms_host_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("status", "live").order("viewer_count", { ascending: false }),
    service.from("agencies").select("*").order("created_at", { ascending: false }),
    service.from("reports").select("*, reporter:users!reports_reporter_id_fkey(id, display_name), reported_user:users!reports_reported_user_id_fkey(id, display_name), room:rooms!reports_room_id_fkey(id, title)").order("created_at", { ascending: false }).limit(50),
    service.from("gifts").select("*").order("sort_order", { ascending: true }).order("coins_price", { ascending: true }),
    service.from("app_settings").select("*").eq("id", 1).maybeSingle(),
    service.from("users").select("created_at").gte("created_at", sevenDaysAgo.toISOString()),
    service.from("transactions").select("created_at").gte("created_at", sevenDaysAgo.toISOString()),
    service.from("users").select("coins_balance, diamonds_balance"),
  ]);

  const balances = (allBalancesRes.data ?? []) as { coins_balance: number; diamonds_balance: number }[];
  const dayMap = new Map<string, { date: string; label: string; users: number; transactions: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, { date: key, label: d.toLocaleDateString("ar-EG", { month: "numeric", day: "numeric" }), users: 0, transactions: 0 });
  }
  for (const row of (recentUsersRes.data ?? []) as { created_at: string }[]) { const b = dayMap.get(row.created_at.slice(0, 10)); if (b) b.users += 1; }
  for (const row of (recentTxRes.data ?? []) as { created_at: string }[]) { const b = dayMap.get(row.created_at.slice(0, 10)); if (b) b.transactions += 1; }

  return (
    <AdminDashboardClient
      initialUsers={(usersRes.data as UserProfile[] | null) ?? []}
      initialData={{
        stats: {
          totalUsers: balances.length,
          activeRoomsCount: activeRoomsRes.data?.length ?? 0,
          totalCoins: balances.reduce((s, u) => s + Number(u.coins_balance || 0), 0),
          totalDiamonds: balances.reduce((s, u) => s + Number(u.diamonds_balance || 0), 0),
        },
        growthChart: Array.from(dayMap.values()),
        activeRooms: (activeRoomsRes.data as Room[] | null) ?? [],
        agencies: (agenciesRes.data as Agency[] | null) ?? [],
        reports: (reportsRes.data as never[]) ?? [],
        gifts: (giftsRes.data as Gift[] | null) ?? [],
        settings: (settingsRes.data as AppSettings | null) ?? null,
      }}
    />
  );
}
