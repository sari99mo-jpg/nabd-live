"use client";

import type { GiftAnimationType } from "@/types/database";

export interface GiftOverlayEvent {
  id: string; senderName: string; receiverName: string; giftName: string; iconUrl: string; quantity: number; animationType: GiftAnimationType;
}

export function GiftOverlay({ events }: { events: GiftOverlayEvent[] }) {
  if (events.length === 0) return null;
  const featured = events[events.length - 1];
  const isRocket = featured.animationType === "rocket";
  const isLuxury = featured.animationType === "luxury";

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden p-4">
      <div key={featured.id} className={`flex flex-col items-center gap-3 rounded-3xl border px-7 py-5 shadow-2xl backdrop-blur-xl ${isLuxury ? "border-amber-400/50 bg-gradient-to-br from-amber-500/25 via-pink-500/20 to-violet-600/30 animate-[giftPop_3s_ease-out_forwards]" : isRocket ? "border-cyan-400/50 bg-gradient-to-br from-cyan-500/25 to-indigo-600/30 animate-[giftRocket_3s_ease-out_forwards]" : "border-pink-400/40 bg-[#141526]/85 animate-[giftPop_2.6s_ease-out_forwards]"}`}>
        <div className="text-6xl drop-shadow-2xl sm:text-7xl">
          {featured.iconUrl.startsWith("http") ? <img src={featured.iconUrl} alt={featured.giftName} className="h-20 w-20 object-contain" /> : <span>{featured.iconUrl}</span>}
        </div>
        <div className="text-center">
          <p className="text-sm font-extrabold text-white sm:text-base">
            <span className="text-pink-300">{featured.senderName}</span> أرسل <span className="text-amber-300">{featured.giftName} ×{featured.quantity}</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-200">إلى {featured.receiverName}</p>
        </div>
      </div>
      <style jsx>{`
        @keyframes giftPop { 0% { transform: scale(0.5); opacity: 0; } 15% { transform: scale(1.12); opacity: 1; } 30% { transform: scale(1); opacity: 1; } 85% { transform: scale(1); opacity: 1; } 100% { transform: scale(0.9) translateY(-20px); opacity: 0; } }
        @keyframes giftRocket { 0% { transform: translateY(120px) scale(0.7); opacity: 0; } 20% { transform: translateY(0) scale(1.1); opacity: 1; } 75% { transform: translateY(-20px) scale(1.05); opacity: 1; } 100% { transform: translateY(-180px) scale(0.8); opacity: 0; } }
      `}</style>
    </div>
  );
}
