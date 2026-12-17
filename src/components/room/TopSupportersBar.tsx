"use client";

import { Trophy } from "lucide-react";
import type { RoomSupporter } from "@/types/database";

export function TopSupportersBar({ supporters }: { supporters: RoomSupporter[] }) {
  if (supporters.length === 0) return null;
  return (
    <div className="flex items-center gap-2 overflow-x-auto rounded-full border border-amber-400/20 bg-black/50 px-3 py-1 backdrop-blur-md">
      <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-amber-300"><Trophy className="h-3 w-3" /> كبار الداعمين:</span>
      <div className="flex items-center gap-2">
        {supporters.slice(0, 3).map((item, idx) => (
          <div key={item.user_id} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px]">
            <span className="font-bold text-amber-300">#{idx + 1}</span>
            <img src={item.supporter?.avatar_url || "/icons/icon-192.svg"} alt={item.supporter?.display_name || "داعم"} className="h-4 w-4 rounded-full object-cover" />
            <span className="max-w-[70px] truncate font-semibold text-white">{item.supporter?.display_name ?? "داعم"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
