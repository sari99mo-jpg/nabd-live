import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Room, UserProfile } from "@/types/database";
import { ExploreFeed } from "@/components/explore/ExploreFeed";

export const dynamic = "force-dynamic";

async function getExploreData(): Promise<{ rooms: Room[]; currentUser: UserProfile | null }> {
  try {
    const supabase = await createServerSupabaseClient();
    const [{ data: roomsData }, { data: authData }] = await Promise.all([
      supabase.from("rooms").select("*, host:users!rooms_host_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified), pk_opponent:users!rooms_pk_opponent_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("status", "live").order("viewer_count", { ascending: false }).limit(40),
      supabase.auth.getUser(),
    ]);
    let currentUser: UserProfile | null = null;
    if (authData.user) {
      const { data: profile } = await supabase.from("users").select("*").eq("id", authData.user.id).maybeSingle<UserProfile>();
      currentUser = profile ?? null;
    }
    return { rooms: (roomsData as Room[] | null) ?? [], currentUser };
  } catch {
    return { rooms: [], currentUser: null };
  }
}

export default async function HomePage() {
  const { rooms, currentUser } = await getExploreData();
  return <ExploreFeed initialRooms={rooms} currentUser={currentUser} />;
}
