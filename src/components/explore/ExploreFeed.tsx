"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Radio, Users, Video, Mic, Swords, Sparkles, Flame, Search, Plus, X, Loader2, BadgeCheck, Crown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import type { Room, RoomType, UserProfile } from "@/types/database";

type FilterKey = "all" | "popular" | "video" | "audio" | "pk" | "new";
const FILTERS: { key: FilterKey; label: string; icon: typeof Flame }[] = [
  { key: "all", label: "الكل", icon: Sparkles }, { key: "popular", label: "الأكثر مشاهدة", icon: Flame },
  { key: "video", label: "بث فيديو", icon: Video }, { key: "audio", label: "غرف صوتية", icon: Mic },
  { key: "pk", label: "تحديات PK", icon: Swords }, { key: "new", label: "جديد", icon: Radio },
];

export function ExploreFeed({ initialRooms, currentUser }: { initialRooms: Room[]; currentUser: UserProfile | null }) {
  const router = useRouter();
  const toast = useToast();
  const [rooms, setRooms] = useState<Room[]>(initialRooms);
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<RoomType>("video");
  const [newMicCount, setNewMicCount] = useState<8 | 12>(8);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const refreshRooms = async () => {
      const { data } = await supabase.from("rooms").select("*, host:users!rooms_host_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified), pk_opponent:users!rooms_pk_opponent_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("status", "live").order("viewer_count", { ascending: false }).limit(40);
      if (data) setRooms(data as Room[]);
    };
    const channel = supabase.channel("explore-rooms-realtime").on("postgres_changes", { event: "*", schema: "public", table: "rooms" }, () => { void refreshRooms(); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...rooms];
    if (activeFilter === "video" || activeFilter === "audio" || activeFilter === "pk") list = list.filter((r) => r.room_type === activeFilter);
    if (q) list = list.filter((r) => r.title.toLowerCase().includes(q) || (r.host?.display_name ?? "").toLowerCase().includes(q));
    if (activeFilter === "new") list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    else if (activeFilter === "popular" || activeFilter === "all") list.sort((a, b) => b.viewer_count - a.viewer_count);
    return list;
  }, [rooms, activeFilter, searchQuery]);

  const handleCreateRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreating(true);
    try {
      const response = await fetch("/api/rooms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: newTitle, room_type: newType, mic_count: newMicCount }) });
      const payload = (await response.json()) as { room?: Room; error?: string };
      if (!response.ok || !payload.room) throw new Error(payload.error || "تعذر إنشاء غرفة البث.");
      toast.success("تم فتح الغرفة بنجاح!");
      setShowCreateModal(false);
      router.push(`/room/${payload.room.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "حدث خطأ غير متوقع.");
    } finally { setCreating(false); }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#17182c] via-[#121322] to-[#1f1229] p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-500/15 px-3 py-1 text-xs font-bold text-pink-300 ring-1 ring-pink-500/30"><Sparkles className="h-3.5 w-3.5" /> بث مباشر وتحديات فورية</span>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">استكشف الغرف المباشرة الآن</h1>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">شاهد البثوث المباشرة، انضم لمايكات الغرف الصوتية، أو تحدَّ المذيعين في جولات PK الحماسية.</p>
          </div>
          <button type="button" onClick={() => { if (!currentUser) { router.push("/auth?redirect=/"); return; } setShowCreateModal(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:opacity-90">
            <Plus className="h-4 w-4" /> بدء بث جديد
          </button>
        </div>
      </section>

      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FILTERS.map((filter) => {
            const Icon = filter.icon;
            return (
              <button key={filter.key} type="button" onClick={() => setActiveFilter(filter.key)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${activeFilter === filter.key ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white shadow" : "border border-white/10 bg-[#121423] text-slate-300 hover:bg-white/5"}`}>
                <Icon className="h-3.5 w-3.5" /> {filter.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ابحث عن غرفة أو مذيع..." className="w-full rounded-xl border border-white/10 bg-[#121423] pe-4 ps-10 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-pink-500 focus:outline-none" />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-base font-bold text-white sm:text-lg">الغرف النشطة</h2><span className="text-xs font-semibold text-slate-400">{filteredRooms.length} غرفة</span></div>
        {filteredRooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 bg-[#10121e] px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 text-pink-400"><Radio className="h-7 w-7" /></div>
            <h3 className="text-base font-bold text-white">لا توجد غرف مطابقة حالياً</h3>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredRooms.map((room) => (
              <Link key={room.id} href={`/room/${room.id}`} className="group overflow-hidden rounded-2xl border border-white/10 bg-[#121423] transition hover:border-pink-500/40">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1a1c30]">
                  <img src={room.cover_url || room.host?.avatar_url || "/icons/icon-512.svg"} alt={room.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md">
                      {room.room_type === "video" && <><Video className="h-3 w-3 text-pink-400" /> فيديو</>}
                      {room.room_type === "audio" && <><Mic className="h-3 w-3 text-cyan-400" /> صوتية ({room.mic_count})</>}
                      {room.room_type === "pk" && <><Swords className="h-3 w-3 text-amber-400" /> تحدي PK</>}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md"><Users className="h-3 w-3 text-emerald-400" /> {room.viewer_count}</span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-3"><p className="truncate text-sm font-bold text-white">{room.title}</p></div>
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <img src={room.host?.avatar_url || "/icons/icon-192.svg"} alt={room.host?.display_name || "مذيع"} className="h-7 w-7 shrink-0 rounded-full object-cover" />
                    <span className="truncate text-xs font-semibold text-slate-200">{room.host?.display_name ?? "مذيع"}</span>
                    {room.host?.is_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {(room.host?.vip_level ?? 0) > 0 && <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"><Crown className="h-2.5 w-2.5" /> {room.host?.vip_level}</span>}
                    <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-300">Lv.{room.host?.level ?? 1}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {showCreateModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#121423] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between"><h3 className="text-lg font-extrabold text-white">إعداد غرفة بث جديدة</h3><button type="button" onClick={() => setShowCreateModal(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button></div>
            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div><label htmlFor="room-title" className="mb-1.5 block text-xs font-semibold text-slate-300">عنوان الغرفة</label><input id="room-title" type="text" required minLength={3} maxLength={80} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="مثال: سهرة دردشة ومسابقات" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white focus:border-pink-500 focus:outline-none" /></div>
              <div className="grid grid-cols-3 gap-2">
                {([{ key: "video", label: "فيديو", icon: Video }, { key: "audio", label: "صوتية", icon: Mic }, { key: "pk", label: "تحدي PK", icon: Swords }] as const).map((opt) => {
                  const Icon = opt.icon;
                  return <button key={opt.key} type="button" onClick={() => setNewType(opt.key)} className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold ${newType === opt.key ? "border-pink-500 bg-pink-500/15 text-white" : "border-white/10 bg-[#09090f] text-slate-400"}`}><Icon className="h-4 w-4 text-pink-400" /> {opt.label}</button>;
                })}
              </div>
              {newType === "audio" && (
                <div className="grid grid-cols-2 gap-2">
                  {([8, 12] as const).map((count) => <button key={count} type="button" onClick={() => setNewMicCount(count)} className={`rounded-xl border py-2.5 text-xs font-bold ${newMicCount === count ? "border-cyan-500 bg-cyan-500/15 text-cyan-200" : "border-white/10 bg-[#09090f] text-slate-400"}`}>{count} مقاعد</button>)}
                </div>
              )}
              <button type="submit" disabled={creating} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 py-3 text-sm font-bold text-white shadow-lg disabled:opacity-50">{creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />} بدء البث المباشر</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
