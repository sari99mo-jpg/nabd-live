"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { LiveKitRoom, RoomAudioRenderer, VideoTrack, useLocalParticipant, useTracks } from "@livekit/components-react";
import { Track } from "livekit-client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { ArrowRight, Users, Heart, UserPlus, UserCheck, Power, Mic, MicOff, Video, VideoOff, Radio, BadgeCheck, Loader2, Gift as GiftIcon, Flag, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import type { Gift, GiftAnimationType, Room, RoomSupporter, UserProfile } from "@/types/database";
import { FloatingHearts, type FloatingHeartItem } from "./FloatingHearts";
import { PkArena } from "./PkArena";
import { AudioStage } from "./AudioStage";
import { RoomChat } from "./RoomChat";
import { GiftDrawer } from "./GiftDrawer";
import { GiftOverlay, type GiftOverlayEvent } from "./GiftOverlay";
import { TopSupportersBar } from "./TopSupportersBar";

interface LiveRoomClientProps { initialRoom: Room; currentUser: UserProfile | null; initialFollowing: boolean; }
const HEART_COLORS = ["text-pink-500", "text-rose-500", "text-amber-400", "text-violet-400", "text-cyan-400"];

function HostVideoView({ room }: { room: Room }) {
  const tracks = useTracks([Track.Source.Camera]);
  const hostTrack = tracks.find((t) => t.participant.identity === room.host_id);
  if (hostTrack) return <VideoTrack trackRef={hostTrack} className="h-full w-full object-cover" />;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0f1120] p-6 text-center">
      <img src={room.host?.avatar_url || "/icons/icon-192.svg"} alt={room.host?.display_name || "المذيع"} className="h-24 w-24 rounded-full object-cover ring-4 ring-pink-500/40" />
      <p className="text-sm font-bold text-white">{room.host?.display_name ?? "المذيع"}</p>
      <p className="text-xs text-slate-400">جاري تجهيز بث الفيديو المباشر...</p>
    </div>
  );
}

function PublisherControls({ isVideoRoom }: { isVideoRoom: boolean }) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)} className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition ${isMicrophoneEnabled ? "border-white/20 bg-black/50 text-white" : "border-rose-500/40 bg-rose-500/30 text-rose-200"}`}>
        {isMicrophoneEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
      </button>
      {isVideoRoom && (
        <button type="button" onClick={() => void localParticipant.setCameraEnabled(!isCameraEnabled)} className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition ${isCameraEnabled ? "border-white/20 bg-black/50 text-white" : "border-rose-500/40 bg-rose-500/30 text-rose-200"}`}>
          {isCameraEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}

export function LiveRoomClient({ initialRoom, currentUser, initialFollowing }: LiveRoomClientProps) {
  const router = useRouter();
  const toast = useToast();
  const [room, setRoom] = useState<Room>(initialRoom);
  const [following, setFollowing] = useState(initialFollowing);
  const [livekitToken, setLivekitToken] = useState<string | null>(null);
  const [livekitServerUrl, setLivekitServerUrl] = useState<string | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [viewerCount, setViewerCount] = useState(initialRoom.viewer_count);
  const [hearts, setHearts] = useState<FloatingHeartItem[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [supporters, setSupporters] = useState<RoomSupporter[]>([]);
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [sendingGift, setSendingGift] = useState(false);
  const [giftEvents, setGiftEvents] = useState<GiftOverlayEvent[]>([]);
  const [coinsBalance, setCoinsBalance] = useState(currentUser?.coins_balance ?? 0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");

  const broadcastChannelRef = useRef<RealtimeChannel | null>(null);
  const isHost = currentUser?.id === room.host_id;

  const refreshGiftsAndSupporters = useCallback(async () => {
    const res = await fetch(`/api/gifts?room_id=${room.id}`);
    if (res.ok) {
      const json = (await res.json()) as { gifts?: Gift[]; supporters?: RoomSupporter[] };
      setGifts(json.gifts ?? []);
      setSupporters(json.supporters ?? []);
    }
  }, [room.id]);

  useEffect(() => { void refreshGiftsAndSupporters(); }, [refreshGiftsAndSupporters]);

  const fetchLivekitToken = useCallback(async () => {
    if (!currentUser) return;
    try {
      const response = await fetch("/api/livekit/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room_id: room.id }) });
      const payload = (await response.json()) as { token?: string; serverUrl?: string; canPublish?: boolean; error?: string };
      if (!response.ok || !payload.token || !payload.serverUrl) { setTokenError(payload.error || "تعذر الاتصال بخادم البث."); return; }
      setLivekitToken(payload.token); setLivekitServerUrl(payload.serverUrl); setCanPublish(Boolean(payload.canPublish)); setTokenError(null);
    } catch { setTokenError("فشل الاتصال بخادم البث المباشر."); }
  }, [currentUser, room.id]);

  useEffect(() => { void fetchLivekitToken(); }, [fetchLivekitToken]);

  const spawnHeart = useCallback((colorIdx?: number) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const colorClass = HEART_COLORS[typeof colorIdx === "number" ? colorIdx % HEART_COLORS.length : Math.floor(Math.random() * HEART_COLORS.length)];
    const xOffset = 10 + Math.floor(Math.random() * 65);
    setHearts((prev) => [...prev.slice(-24), { id, xOffset, colorClass }]);
    window.setTimeout(() => setHearts((prev) => prev.filter((h) => h.id !== id)), 2200);
  }, []);

  const triggerGiftAnimation = useCallback((evt: GiftOverlayEvent) => {
    setGiftEvents((prev) => [...prev.slice(-5), evt]);
    window.setTimeout(() => setGiftEvents((prev) => prev.filter((item) => item.id !== evt.id)), 3000);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const roomChannel = supabase.channel(`room-db-${room.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` }, async () => {
        const res = await fetch(`/api/rooms/${room.id}`);
        if (res.ok) {
          const json = (await res.json()) as { room?: Room };
          if (json.room) { setRoom(json.room); if (json.room.status !== "live") toast.info("انتهى البث المباشر في هذه الغرفة."); }
        }
        void fetchLivekitToken();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_supporters", filter: `room_id=eq.${room.id}` }, () => { void refreshGiftsAndSupporters(); }).subscribe();

    const eventsChannel = supabase.channel(`room-events-${room.id}`, { config: { presence: { key: currentUser?.id || `guest_${Date.now()}` } } });
    eventsChannel
      .on("broadcast", { event: "heart" }, (msg) => { spawnHeart(typeof msg.payload?.colorIdx === "number" ? msg.payload.colorIdx : undefined); })
      .on("broadcast", { event: "gift_overlay" }, (msg) => {
        const p = msg.payload as Partial<GiftOverlayEvent> | undefined;
        if (p?.id && p.giftName && p.senderName && p.receiverName && p.iconUrl) {
          triggerGiftAnimation({ id: p.id, senderName: p.senderName, receiverName: p.receiverName, giftName: p.giftName, iconUrl: p.iconUrl, quantity: p.quantity ?? 1, animationType: (p.animationType as GiftAnimationType) || "pulse" });
        }
      })
      .on("presence", { event: "sync" }, () => {
        const count = Math.max(1, Object.keys(eventsChannel.presenceState()).length);
        setViewerCount(count);
        if (isHost) void fetch(`/api/rooms/${room.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sync_viewers", viewer_count: count }) });
      })
      .subscribe(async (status) => { if (status === "SUBSCRIBED") await eventsChannel.track({ user_id: currentUser?.id ?? "guest", online_at: new Date().toISOString() }); });

    broadcastChannelRef.current = eventsChannel;
    return () => { void supabase.removeChannel(roomChannel); void supabase.removeChannel(eventsChannel); broadcastChannelRef.current = null; };
  }, [currentUser?.id, fetchLivekitToken, isHost, refreshGiftsAndSupporters, room.id, spawnHeart, toast, triggerGiftAnimation]);

  const handleSendHeart = async () => {
    const colorIdx = Math.floor(Math.random() * HEART_COLORS.length);
    spawnHeart(colorIdx);
    if (broadcastChannelRef.current) await broadcastChannelRef.current.send({ type: "broadcast", event: "heart", payload: { colorIdx } });
  };

  const handleSendGift = async ({ gift, quantity, receiverId }: { gift: Gift; quantity: 1 | 5 | 10; receiverId: string }) => {
    if (!currentUser) { router.push(`/auth?redirect=/room/${room.id}`); return; }
    setSendingGift(true);
    try {
      const res = await fetch("/api/gifts/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room_id: room.id, receiver_id: receiverId, gift_id: gift.id, quantity }) });
      const json = (await res.json()) as { result?: { new_coins_balance: number; gift_name: string; icon_url: string; animation_type: GiftAnimationType; receiver_name: string }; error?: string };
      if (!res.ok || !json.result) { toast.error(json.error || "تعذر إرسال الهدية."); return; }
      setCoinsBalance(json.result.new_coins_balance);
      setGiftDrawerOpen(false);
      const overlayEvent: GiftOverlayEvent = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, senderName: currentUser.display_name,
        receiverName: json.result.receiver_name, giftName: json.result.gift_name, iconUrl: json.result.icon_url,
        quantity, animationType: json.result.animation_type,
      };
      triggerGiftAnimation(overlayEvent);
      if (broadcastChannelRef.current) await broadcastChannelRef.current.send({ type: "broadcast", event: "gift_overlay", payload: overlayEvent });
      void refreshGiftsAndSupporters();
    } finally { setSendingGift(false); }
  };

  const handleToggleFollow = async () => {
    if (!currentUser) { router.push(`/auth?redirect=/room/${room.id}`); return; }
    setActionLoading(true);
    try {
      const res = await fetch("/api/follows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target_user_id: room.host_id }) });
      const json = (await res.json()) as { following?: boolean; error?: string };
      if (!res.ok) { toast.error(json.error || "تعذر تحديث المتابعة."); return; }
      setFollowing(Boolean(json.following));
      toast.success(json.following ? "تمت متابعة المذيع." : "تم إلغاء المتابعة.");
    } finally { setActionLoading(false); }
  };

  const handleMicAction = async (payload: { action: string; slot_index?: number; target_user_id?: string }) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/rooms/${room.id}/mics`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = (await res.json()) as { mic_slots?: Room["mic_slots"]; mic_requests?: Room["mic_requests"]; error?: string };
      if (!res.ok) { toast.error(json.error || "تعذر تنفيذ أمر المايك."); return; }
      setRoom((prev) => ({ ...prev, mic_slots: json.mic_slots ?? prev.mic_slots, mic_requests: json.mic_requests ?? prev.mic_requests }));
      void fetchLivekitToken();
    } finally { setActionLoading(false); }
  };

  const handlePkAction = async (action: "join_opponent" | "restart_round") => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/rooms/${room.id}/pk`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, duration_minutes: 5 }) });
      const json = (await res.json()) as { room?: Room; error?: string };
      if (!res.ok || !json.room) { toast.error(json.error || "تعذر تحديث تحدي PK."); return; }
      setRoom((prev) => ({ ...prev, ...json.room }));
      void fetchLivekitToken();
    } finally { setActionLoading(false); }
  };

  const handleEndBroadcast = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/rooms/${room.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "end" }) });
      if (res.ok) { toast.info("تم إنهاء البث."); router.push("/"); router.refresh(); }
    } finally { setActionLoading(false); }
  };

  const handleSubmitReport = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await fetch("/api/reports", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reported_user_id: room.host_id, room_id: room.id, reason: reportReason, details: reportDetails }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) { toast.error(json.error || "تعذر إرسال البلاغ."); return; }
    toast.success("تم إرسال البلاغ للإدارة بنجاح.");
    setReportOpen(false); setReportReason(""); setReportDetails("");
  };

  if (room.status !== "live") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <Radio className="h-12 w-12 text-pink-400" />
        <h1 className="text-xl font-extrabold text-white">انتهى البث المباشر</h1>
        <Link href="/" className="rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white">العودة للاستكشاف</Link>
      </div>
    );
  }

  return (
    <div className="relative flex h-dvh w-full max-w-full flex-col overflow-hidden bg-[#09090f]">
      <header className="absolute inset-x-0 top-0 z-30 space-y-2 bg-gradient-to-b from-black/80 to-transparent p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 rounded-full border border-white/10 bg-black/50 p-1 pe-3 backdrop-blur-md">
            <img src={room.host?.avatar_url || "/icons/icon-192.svg"} alt={room.host?.display_name || "المذيع"} className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-pink-500/50" />
            <div className="min-w-0">
              <div className="flex items-center gap-1"><p className="truncate text-xs font-bold text-white">{room.host?.display_name}</p>{room.host?.is_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />}</div>
              <p className="truncate text-[10px] text-slate-300">{room.title}</p>
            </div>
            {!isHost && (
              <button type="button" disabled={actionLoading} onClick={() => void handleToggleFollow()} className={`ms-1 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${following ? "bg-white/15 text-slate-200" : "bg-pink-500 text-white hover:bg-pink-400"}`}>
                {following ? <><UserCheck className="h-3 w-3" /> متابَع</> : <><UserPlus className="h-3 w-3" /> متابعة</>}
              </button>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md"><Users className="h-3.5 w-3.5 text-emerald-400" /> {viewerCount}</span>
            {!isHost && currentUser && <button type="button" onClick={() => setReportOpen(true)} aria-label="إبلاغ" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/55 text-slate-300 hover:text-rose-400"><Flag className="h-4 w-4" /></button>}
            {isHost && <button type="button" disabled={actionLoading} onClick={() => void handleEndBroadcast()} className="inline-flex items-center gap-1 rounded-full bg-rose-600/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"><Power className="h-3.5 w-3.5" /> <span className="hidden sm:inline">إنهاء البث</span></button>}
            <Link href="/" aria-label="خروج" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white backdrop-blur-md hover:bg-white/15"><ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
        <div className="flex justify-start"><TopSupportersBar supporters={supporters} /></div>
      </header>

      <div className="relative flex-1 overflow-hidden pt-20 pb-28">
        {!currentUser ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center"><Radio className="h-12 w-12 text-pink-400" /><p className="text-sm font-bold text-white">سجّل دخولك للانضمام إلى البث المباشر</p><Link href={`/auth?redirect=/room/${room.id}`} className="rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-6 py-2.5 text-xs font-bold text-white">تسجيل الدخول</Link></div>
        ) : tokenError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"><p className="text-sm font-bold text-rose-300">{tokenError}</p></div>
        ) : !livekitToken || !livekitServerUrl ? (
          <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-300"><Loader2 className="h-5 w-5 animate-spin text-pink-400" /> جاري الاتصال بالبث المباشر...</div>
        ) : (
          <LiveKitRoom token={livekitToken} serverUrl={livekitServerUrl} connect={true} audio={canPublish} video={canPublish && room.room_type !== "audio"} className="h-full w-full">
            <RoomAudioRenderer />
            {room.room_type === "video" && <HostVideoView room={room} />}
            {room.room_type === "audio" && <AudioStage hostId={room.host_id} currentUserId={currentUser.id} micSlots={room.mic_slots} micRequests={room.mic_requests} onMicAction={handleMicAction} />}
            {room.room_type === "pk" && <PkArena room={room} currentUserId={currentUser.id} onJoinOpponent={() => handlePkAction("join_opponent")} onRestartRound={() => handlePkAction("restart_round")} actionLoading={actionLoading} />}
            {canPublish && room.room_type !== "audio" && <div className="absolute bottom-64 start-4 z-30"><PublisherControls isVideoRoom={room.room_type === "video"} /></div>}
          </LiveKitRoom>
        )}
      </div>

      <GiftOverlay events={giftEvents} />
      <FloatingHearts hearts={hearts} />

      <footer className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-3 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-3 sm:p-4">
        <RoomChat roomId={room.id} currentUserId={currentUser?.id ?? null} currentUserDisplayName={currentUser?.display_name ?? null} onQuickMessageError={(m) => toast.error(m)} />
        <div className="pointer-events-auto flex shrink-0 flex-col items-center gap-2">
          <button type="button" onClick={() => { if (!currentUser) { router.push(`/auth?redirect=/room/${room.id}`); return; } setGiftDrawerOpen(true); }} aria-label="متجر الهدايا" className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-lg transition active:scale-90"><GiftIcon className="h-5 w-5" /></button>
          <button type="button" onClick={() => void handleSendHeart()} aria-label="إرسال قلب" className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-lg transition active:scale-90"><Heart className="h-5 w-5 fill-current" /></button>
        </div>
      </footer>

      <GiftDrawer isOpen={giftDrawerOpen} onClose={() => setGiftDrawerOpen(false)} gifts={gifts} room={room} coinsBalance={coinsBalance} sending={sendingGift} onSendGift={handleSendGift} />

      {reportOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={handleSubmitReport} className="w-full max-w-md space-y-4 rounded-3xl border border-white/10 bg-[#121423] p-6">
            <div className="flex items-center justify-between"><h3 className="text-base font-bold text-white">إبلاغ عن مخالفة</h3><button type="button" onClick={() => setReportOpen(false)} className="text-slate-400 hover:text-white"><X className="h-5 w-5" /></button></div>
            <input type="text" required minLength={3} value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder="سبب البلاغ (مثال: محتوى غير لائق)" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <textarea rows={3} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="تفاصيل إضافية (اختياري)" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <button type="submit" className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white">إرسال البلاغ</button>
          </form>
        </div>
      )}
    </div>
  );
}
