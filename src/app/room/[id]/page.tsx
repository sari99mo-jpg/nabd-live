import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Room, UserProfile } from "@/types/database";
import { LiveRoomClient } from "@/components/room/LiveRoomClient";

export const dynamic = "force-dynamic";

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: roomData } = await supabase
    .from("rooms")
    .select("*, host:users!rooms_host_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified), pk_opponent:users!rooms_pk_opponent_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)")
    .eq("id", id).maybeSingle();
  if (!roomData) notFound();

  const room = roomData as Room;
  const { data: { user } } = await supabase.auth.getUser();
  let currentUser: UserProfile | null = null;
  let initialFollowing = false;
  if (user) {
    const [{ data: profile }, { data: followRow }] = await Promise.all([
      supabase.from("users").select("*").eq("id", user.id).maybeSingle<UserProfile>(),
      supabase.from("follows").select("follower_id").eq("follower_id", user.id).eq("following_id", room.host_id).maybeSingle(),
    ]);
    currentUser = profile ?? null;
    initialFollowing = Boolean(followRow);
  }
  return <LiveRoomClient initialRoom={room} currentUser={currentUser} initialFollowing={initialFollowing} />;
}
