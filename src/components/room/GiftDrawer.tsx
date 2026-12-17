"use client";

import { useState } from "react";
import { Coins, Gift as GiftIcon, Loader2, Send, X } from "lucide-react";
import type { Gift, Room } from "@/types/database";

interface GiftDrawerProps {
  isOpen: boolean; onClose: () => void; gifts: Gift[]; room: Room; coinsBalance: number; sending: boolean;
  onSendGift: (params: { gift: Gift; quantity: 1 | 5 | 10; receiverId: string }) => Promise<void>;
}

const QUANTITIES: readonly (1 | 5 | 10)[] = [1, 5, 10];

export function GiftDrawer({ isOpen, onClose, gifts, room, coinsBalance, sending, onSendGift }: GiftDrawerProps) {
  const [selectedGiftId, setSelectedGiftId] = useState<string>(gifts[0]?.id ?? "");
  const [quantity, setQuantity] = useState<1 | 5 | 10>(1);
  const [receiverId, setReceiverId] = useState<string>(room.host_id);
  if (!isOpen) return null;

  const activeGift = gifts.find((g) => g.id === selectedGiftId) ?? gifts[0] ?? null;
  const receivers = [
    { id: room.host_id, name: room.host?.display_name ?? "المذيع الأساسي" },
    ...(room.room_type === "pk" && room.pk_opponent ? [{ id: room.pk_opponent.id, name: `${room.pk_opponent.display_name} (منافس PK)` }] : []),
  ];
  const effectiveReceiverId = receivers.some((r) => r.id === receiverId) ? receiverId : room.host_id;

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-2xl rounded-t-3xl border-t border-white/15 bg-[#121423]/98 p-4 shadow-2xl backdrop-blur-xl sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GiftIcon className="h-5 w-5 text-pink-400" />
          <h3 className="text-sm font-extrabold text-white">متجر الهدايا</h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
            <Coins className="h-3.5 w-3.5" /> {coinsBalance.toLocaleString("ar-EG")}
          </span>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
      </div>

      {receivers.length > 1 && (
        <div className="mb-3 flex items-center gap-2">
          <span className="text-xs text-slate-400">إهداء إلى:</span>
          {receivers.map((rec) => (
            <button key={rec.id} type="button" onClick={() => setReceiverId(rec.id)} className={`rounded-xl px-3 py-1 text-xs font-bold transition ${effectiveReceiverId === rec.id ? "bg-pink-500 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>{rec.name}</button>
          ))}
        </div>
      )}

      {gifts.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-400">لا توجد هدايا مفعلة حالياً.</p>
      ) : (
        <div className="grid max-h-52 grid-cols-3 gap-2.5 overflow-y-auto pb-2 sm:grid-cols-4">
          {gifts.map((gift) => {
            const selected = activeGift?.id === gift.id;
            return (
              <button key={gift.id} type="button" onClick={() => setSelectedGiftId(gift.id)} className={`flex flex-col items-center justify-center gap-1 rounded-2xl border p-2.5 text-center transition ${selected ? "border-pink-500 bg-pink-500/15 shadow-lg shadow-pink-500/15" : "border-white/10 bg-[#09090f] hover:border-white/25"}`}>
                <div className="text-3xl">{gift.icon_url.startsWith("http") ? <img src={gift.icon_url} alt={gift.name} className="h-9 w-9 object-contain" /> : <span>{gift.icon_url}</span>}</div>
                <p className="w-full truncate text-[11px] font-bold text-white">{gift.name}</p>
                <p className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300"><Coins className="h-3 w-3" /> {gift.coins_price}</p>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
        <div className="flex items-center gap-1.5">
          {QUANTITIES.map((qty) => (
            <button key={qty} type="button" onClick={() => setQuantity(qty)} className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${quantity === qty ? "bg-violet-600 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>×{qty}</button>
          ))}
        </div>
        <button type="button" disabled={!activeGift || sending} onClick={() => { if (activeGift) void onSendGift({ gift: activeGift, quantity, receiverId: effectiveReceiverId }); }} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:opacity-90 disabled:opacity-50">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          إرسال ({activeGift ? (activeGift.coins_price * quantity).toLocaleString("ar-EG") : 0} عملة)
        </button>
      </div>
    </div>
  );
}
