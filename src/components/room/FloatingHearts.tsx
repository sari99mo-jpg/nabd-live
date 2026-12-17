"use client";

import { Heart } from "lucide-react";

export interface FloatingHeartItem { id: string; xOffset: number; colorClass: string; }

export function FloatingHearts({ hearts }: { hearts: FloatingHeartItem[] }) {
  return (
    <div className="pointer-events-none fixed bottom-24 end-4 z-30 h-72 w-24 overflow-hidden">
      {hearts.map((heart) => (
        <div key={heart.id} style={{ insetInlineEnd: `${heart.xOffset}%` }} className="absolute bottom-0 animate-[floatUp_2.2s_ease-out_forwards]">
          <Heart className={`h-7 w-7 fill-current drop-shadow-lg ${heart.colorClass}`} />
        </div>
      ))}
      <style jsx>{`
        @keyframes floatUp {
          0% { transform: translateY(0) scale(0.7); opacity: 0.95; }
          50% { transform: translateY(-130px) scale(1.15) translateX(-10px); opacity: 0.9; }
          100% { transform: translateY(-260px) scale(0.9) translateX(8px); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
