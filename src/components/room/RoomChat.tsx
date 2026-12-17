"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Crown, Send, BadgeCheck, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { RoomMessage } from "@/types/database";

interface RoomChatProps { roomId: string; currentUserId: string | null; currentUserDisplayName: string | null; onQuickMessageError: (msg: string) => void; }
const QUICK_REPLIES = ["أهلاً بالجميع 👋", "بث رائع 🔥", "عاش المذيع 👏", "منورين ✨"];

export function RoomChat({ roomId, currentUserId, currentUserDisplayName, onQuickMessageError }: RoomChatProps) {
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const joinedSentRef = useRef(false);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      const res = await fetch(`/api/rooms/${roomId}/messages`);
      if (res.ok && active) {
        const json = (await res.json()) as { messages?: RoomMessage[] };
        setMessages(json.messages ?? []);
      }
    };
    void loadInitial();

    if (currentUserId && currentUserDisplayName && !joinedSentRef.current) {
      joinedSentRef.current = true;
      void fetch(`/api/rooms/${roomId}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: `انضم ${currentUserDisplayName} إلى الغرفة`, message_type: "join" }),
      });
    }

    const supabase = createClient();
    const channel = supabase.channel(`room-chat-${roomId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` }, async (payload) => {
        const insertedId = (payload.new as { id?: string }).id;
        if (!insertedId) return;
        const { data } = await supabase.from("messages").select("*, sender:users!messages_user_id_fkey(id, display_name, avatar_url, level, vip_level, is_verified)").eq("id", insertedId).maybeSingle();
        if (data && active) {
          const msg = data as RoomMessage;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-60), msg]));
        }
      }).subscribe();

    return () => { active = false; void supabase.removeChannel(channel); };
  }, [currentUserDisplayName, currentUserId, roomId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);

  const sendMessage = async (text: string) => {
    if (!currentUserId) { onQuickMessageError("سجّل دخولك أولاً للمشاركة في الدردشة."); return; }
    const clean = text.trim();
    if (!clean) return;
    setSending(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/messages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: clean, message_type: "chat" }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) { onQuickMessageError(json.error || "تعذر إرسال الرسالة."); return; }
      setInput("");
    } finally { setSending(false); }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void sendMessage(input); };

  return (
    <div className="pointer-events-auto flex w-full max-w-md flex-col gap-2">
      <div className="max-h-48 space-y-1.5 overflow-y-auto pe-1 sm:max-h-56">
        {messages.map((msg) => {
          const isGift = msg.message_type === "gift";
          const isJoin = msg.message_type === "join";
          return (
            <div key={msg.id} className={`rounded-2xl px-3 py-1.5 text-xs backdrop-blur-md ${isGift ? "border border-amber-400/40 bg-amber-500/20 text-amber-100" : isJoin ? "bg-emerald-500/15 text-emerald-200" : "bg-black/55 text-slate-100"}`}>
              <div className="inline-flex flex-wrap items-center gap-1.5 leading-relaxed">
                {msg.sender && (
                  <>
                    <span className="rounded bg-violet-500/40 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">Lv.{msg.sender.level}</span>
                    {msg.sender.vip_level > 0 && <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"><Crown className="h-2.5 w-2.5" /> VIP {msg.sender.vip_level}</span>}
                    <span className="inline-flex items-center gap-0.5 font-bold text-pink-300">
                      {msg.sender.display_name}{msg.sender.is_verified && <BadgeCheck className="h-3 w-3 text-sky-400" />}:
                    </span>
                  </>
                )}
                {isGift && <Sparkles className="h-3 w-3 text-amber-300" />}
                <span>{msg.content}</span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {QUICK_REPLIES.map((reply) => (
          <button key={reply} type="button" disabled={sending} onClick={() => void sendMessage(reply)} className="shrink-0 rounded-full border border-white/10 bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-slate-200 backdrop-blur-md transition hover:border-pink-500/50 hover:text-white">{reply}</button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input type="text" maxLength={250} value={input} onChange={(e) => setInput(e.target.value)} placeholder={currentUserId ? "اكتب رسالة..." : "سجّل دخولك للدردشة..."} className="min-w-0 flex-1 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-xs text-white placeholder:text-slate-400 backdrop-blur-md focus:border-pink-500 focus:outline-none" />
        <button type="submit" disabled={sending || !input.trim()} aria-label="إرسال رسالة" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pink-500 text-white transition hover:bg-pink-400 disabled:opacity-40"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
