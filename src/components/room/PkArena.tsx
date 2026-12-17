"use client";

import { useEffect, useState } from "react";
import { VideoTrack, useTracks } from "@livekit/components-react";
import { Track } from "livekit-client";
import { Swords, Timer, UserPlus, RotateCcw, Loader2 } from "lucide-react";
import type { Room } from "@/types/database";

interface PkArenaProps {
  room: Room; currentUserId: string | null; onJoinOpponent: () => Promise<void>; onRestartRound: () => Promise<void>; actionLoading: boolean;
}

function formatCountdown(targetIso: string | null): string {
  if (!targetIso) return "00:00";
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - Date.now()) / 1000));
  return `${String(Math.floor(diffSec / 60)).padStart(2, "0")}:${String(diffSec % 60).padStart(2, "0")}`;
}

export function PkArena({ room, currentUserId, onJoinOpponent, onRestartRound, actionLoading }: PkArenaProps) {
  const [countdown, setCountdown] = useState(() => formatCountdown(room.pk_ends_at));
  const tracks = useTracks([Track.Source.Camera]);

  useEffect(() => {
    setCountdown(formatCountdown(room.pk_ends_at));
    const timer = window.setInterval(() => setCountdown(formatCountdown(room.pk_ends_at)), 1000);
    return () => window.clearInterval(timer);
  }, [room.pk_ends_at]);

  const hostTrack = tracks.find((t) => t.participant.identity === room.host_id);
  const opponentTrack = room.pk_opponent_id ? tracks.find((t) => t.participant.identity === room.pk_opponent_id) : undefined;
  const totalScore = room.pk_host_score + room.pk_opponent_score;
  const hostPercent = totalScore === 0 ? 50 : Math.min(92, Math.max(8, Math.round((room.pk_host_score / totalScore) * 100)));
  const isHost = currentUserId === room.host_id;

  return (
    <div className="relative flex h-full w-full flex-col justify-center bg-[#09090f] p-2 sm:p-4">
      <div className="mx-auto mb-3 w-full max-w-4xl space-y-2 rounded-2xl border border-white/10 bg-[#121423]/90 p-3 backdrop-blur-md">
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span className="text-pink-400">{room.host?.display_name ?? "المذيع"}: {room.pk_host_score}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1 text-amber-300"><Timer className="h-3.5 w-3.5" /> {countdown}</span>
          <span className="text-cyan-400">{room.pk_opponent?.display_name ?? "بانتظار منافس"}: {room.pk_opponent_score}</span>
        </div>
        <div className="relative flex h-3.5 w-full overflow-hidden rounded-full bg-cyan-500/80">
          <div style={{ width: `${hostPercent}%` }} className="h-full bg-gradient-to-r from-pink-500 to-rose-500 transition-all duration-500" />
          <div className="absolute inset-0 flex items-center justify-center"><Swords className="h-3.5 w-3.5 text-white drop-shadow" /></div>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-4xl flex-1 grid-cols-2 gap-2 overflow-hidden sm:gap-3">
        <div className="relative overflow-hidden rounded-2xl border-2 border-pink-500/50 bg-[#131526]">
          {hostTrack ? <VideoTrack trackRef={hostTrack} className="h-full w-full object-cover" /> : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
              <img src={room.host?.avatar_url || "/icons/icon-192.svg"} alt={room.host?.display_name || "المذيع"} className="h-20 w-20 rounded-full object-cover ring-2 ring-pink-500" />
              <p className="text-xs font-bold text-white">{room.host?.display_name}</p>
            </div>
          )}
          <span className="absolute bottom-2 start-2 rounded-lg bg-pink-600/85 px-2.5 py-1 text-[11px] font-bold text-white">{room.host?.display_name}</span>
        </div>

        <div className="relative overflow-hidden rounded-2xl border-2 border-cyan-500/50 bg-[#131526]">
          {opponentTrack ? <VideoTrack trackRef={opponentTrack} className="h-full w-full object-cover" /> : room.pk_opponent ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
              <img src={room.pk_opponent.avatar_url || "/icons/icon-192.svg"} alt={room.pk_opponent.display_name} className="h-20 w-20 rounded-full object-cover ring-2 ring-cyan-500" />
              <p className="text-xs font-bold text-white">{room.pk_opponent.display_name}</p>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
              <Swords className="h-10 w-10 text-cyan-400/70" />
              <p className="text-xs font-semibold text-slate-300">المقعد شاغر للمنافسة</p>
              {currentUserId && !isHost && (
                <button type="button" disabled={actionLoading} onClick={() => void onJoinOpponent()} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50">
                  {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />} انضم كمنافس
                </button>
              )}
            </div>
          )}
          {room.pk_opponent && <span className="absolute bottom-2 start-2 rounded-lg bg-cyan-600/85 px-2.5 py-1 text-[11px] font-bold text-white">{room.pk_opponent.display_name}</span>}
        </div>
      </div>

      {isHost && (
        <div className="mt-3 flex justify-center">
          <button type="button" disabled={actionLoading} onClick={() => void onRestartRound()} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25">
            <RotateCcw className="h-3.5 w-3.5" /> بدء جولة PK جديدة (5 دقائق)
          </button>
        </div>
      )}
    </div>
  );
}
