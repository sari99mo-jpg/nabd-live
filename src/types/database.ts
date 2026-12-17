export type UserRole = "user" | "moderator" | "admin";
export type RoomType = "video" | "audio" | "pk";
export type RoomStatus = "live" | "ended" | "terminated";
export type MessageType = "chat" | "system" | "gift" | "join";
export type GiftAnimationType = "pulse" | "burst" | "luxury" | "rocket";
export type TransactionType = "topup" | "gift_sent" | "gift_received" | "withdrawal" | "admin_adjustment" | "agency_commission";
export type TransactionStatus = "pending" | "completed" | "rejected";
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

export interface Agency { id: string; name: string; code: string; owner_id: string | null; commission_rate: number; is_active: boolean; created_at: string; updated_at: string; }

export interface UserProfile {
  id: string; username: string | null; display_name: string; avatar_url: string | null; bio: string; email: string | null; phone: string | null;
  level: number; xp: number; vip_level: number; coins_balance: number; diamonds_balance: number; role: UserRole;
  is_verified: boolean; is_banned: boolean; ban_reason: string | null; banned_until: string | null; agency_id: string | null;
  followers_count: number; following_count: number; created_at: string; updated_at: string;
  agency?: Pick<Agency, "id" | "name" | "code"> | null;
}

export interface MicSlot { index: number; user_id: string | null; display_name: string | null; avatar_url: string | null; is_muted: boolean; is_locked: boolean; }
export interface MicRequest { user_id: string; display_name: string; avatar_url: string | null; requested_at: string; }
export type RoomHostSummary = Pick<UserProfile, "id" | "display_name" | "avatar_url" | "level" | "vip_level" | "is_verified">;

export interface Room {
  id: string; host_id: string; title: string; cover_url: string | null; room_type: RoomType; status: RoomStatus;
  livekit_room_name: string; viewer_count: number; mic_count: number; mic_slots: MicSlot[]; mic_requests: MicRequest[];
  pk_opponent_id: string | null; pk_host_score: number; pk_opponent_score: number; pk_ends_at: string | null;
  created_at: string; ended_at: string | null; host?: RoomHostSummary; pk_opponent?: RoomHostSummary | null;
}

export interface RoomMessage {
  id: string; room_id: string; user_id: string; content: string; message_type: MessageType;
  metadata: Record<string, string | number | boolean | null>; created_at: string; sender?: RoomHostSummary;
}

export interface RoomSupporter {
  room_id: string; user_id: string; total_coins: number; updated_at: string;
  supporter?: Pick<UserProfile, "id" | "display_name" | "avatar_url" | "level" | "vip_level">;
}

export interface AppSettings { id: number; app_name: string; logo_url: string; commission_rate: number; min_withdrawal_diamonds: number; maintenance_mode: boolean; updated_at: string; }
export interface Gift { id: string; name: string; icon_url: string; animation_type: GiftAnimationType; coins_price: number; diamonds_value: number; is_active: boolean; sort_order: number; created_at: string; }
export interface TransactionRecord { id: string; user_id: string; related_user_id: string | null; room_id: string | null; gift_id: string | null; tx_type: TransactionType; coins_delta: number; diamonds_delta: number; description: string; status: TransactionStatus; created_at: string; }
export interface ReportRecord { id: string; reporter_id: string; reported_user_id: string | null; room_id: string | null; reason: string; details: string; status: ReportStatus; reviewed_by: string | null; created_at: string; updated_at: string; }
