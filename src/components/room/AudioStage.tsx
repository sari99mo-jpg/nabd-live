"use client";

import { useSpeakingParticipants } from "@livekit/components-react";
import { Mic, MicOff, Lock, Unlock, UserCheck, UserX, Hand } from "lucide-react";
import type { MicRequest, MicSlot } from "@/types/database";

interface AudioStageProps {
  hostId: string; currentUserId: string | null; micSlots: MicSlot[]; micRequests: MicRequest[];
  onMicAction: (payload: { action: string; slot_index?: number; target_user_id?: string }) => Promise<void>;
}

export function AudioStage({ hostId, currentUserId, micSlots, micRequests, onMicAction }: AudioStageProps) {
  const speakingParticipants = useSpeakingParticipants();
  const speakingIds = new Set(speakingParticipants.map((p) => p.identity));
  const isHost = currentUserId === hostId;
  const mySlot = micSlots.find((s) => s.user_id === currentUserId);
  const hasRequested = micRequests.some((r) => r.user_id === currentUserId);
  const gridColsClass = micSlots.length > 8 ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-4";

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col justify-between gap-4 p-3 sm:p-6">
      <div className={`grid gap-3 sm:gap-4 ${gridColsClass}`}>
        {micSlots.map((slot) => {
          const isOccupied = Boolean(slot.user_id);
          const isSpeaking = slot.user_id ? speakingIds.has(slot.user_id) : false;
          const isMine = slot.user_id === currentUserId;
          return (
            <div key={slot.index} className={`relative flex flex-col items-center justify-center rounded-2xl border p-3 transition ${isSpeaking && !slot.is_muted ? "border-emerald-400 bg-emerald-500/10 shadow-lg shadow-emerald-500/20" : isOccupied ? "border-white/15 bg-[#15182b]" : "border-dashed border-white/10 bg-[#101221]"}`}>
              <span className="absolute start-2 top-2 text-[10px] font-bold text-slate-500">#{slot.index + 1}</span>
              {isHost && slot.index > 0 && (
                <button type="button" onClick={() => void onMicAction({ action: "toggle_lock", slot_index: slot.index })} className="absolute end-2 top-2 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white">
                  {slot.is_locked ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : <Unlock className="h-3.5 w-3.5" />}
                </button>
              )}
              {isOccupied ? (
                <>
                  <div className={`relative h-14 w-14 overflow-hidden rounded-full ring-2 transition ${isSpeaking && !slot.is_muted ? "ring-emerald-400 ring-offset-2 ring-offset-[#09090f]" : "ring-pink-500/40"}`}>
                    <img src={slot.avatar_url || "/icons/icon-192.svg"} alt={slot.display_name || "متحدث"} className="h-full w-full object-cover" />
                  </div>
                  <p className="mt-2 max-w-full truncate text-xs font-bold text-white">{slot.display_name}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {(isMine || isHost) && (
                      <button type="button" onClick={() => void onMicAction({ action: "toggle_mute", slot_index: slot.index })} className={`rounded-lg p-1 text-xs ${slot.is_muted ? "bg-rose-500/20 text-rose-300" : "bg-emerald-500/20 text-emerald-300"}`}>
                        {slot.is_muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      </button>
                    )}
                    {isHost && slot.index > 0 && (
                      <button type="button" onClick={() => void onMicAction({ action: "kick", slot_index: slot.index })} className="rounded-lg bg-white/5 p-1 text-rose-300 hover:bg-rose-500/20">
                        <UserX className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <button type="button" disabled={slot.is_locked || !currentUserId} onClick={() => void onMicAction({ action: isHost ? "claim_slot" : "request", slot_index: slot.index })} className="flex flex-col items-center gap-1.5 py-2 text-slate-400 transition hover:text-pink-300 disabled:opacity-40">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/5">{slot.is_locked ? <Lock className="h-5 w-5 text-amber-400" /> : <Mic className="h-5 w-5" />}</div>
                  <span className="text-[11px] font-semibold">{slot.is_locked ? "مقفل" : "متاح"}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#121423]/90 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {mySlot ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => void onMicAction({ action: "toggle_mute", slot_index: mySlot.index })} className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${mySlot.is_muted ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/20 text-emerald-200"}`}>
                {mySlot.is_muted ? <><MicOff className="h-4 w-4" /> فتح المايك</> : <><Mic className="h-4 w-4" /> كتم المايك</>}
              </button>
              {mySlot.index > 0 && (
                <button type="button" onClick={() => void onMicAction({ action: "leave" })} className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-rose-500/20">النزول من المايك</button>
              )}
            </div>
          ) : currentUserId && !isHost ? (
            <button type="button" onClick={() => void onMicAction({ action: hasRequested ? "cancel_request" : "request" })} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${hasRequested ? "bg-amber-500/20 text-amber-200" : "bg-gradient-to-r from-pink-500 to-violet-600 text-white"}`}>
              <Hand className="h-4 w-4" /> {hasRequested ? "إلغاء طلب المايك" : "طلب الصعود للمايك"}
            </button>
          ) : (
            <span className="text-xs text-slate-400">{isHost ? `طلبات الصعود للمايك (${micRequests.length})` : "سجّل دخولك لطلب الصعود للمايك"}</span>
          )}
        </div>
        {isHost && micRequests.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-white/10 pt-2.5">
            {micRequests.map((req) => (
              <div key={req.user_id} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#09090f] px-3 py-1.5 text-xs">
                <span className="font-bold text-white">{req.display_name}</span>
                <button type="button" onClick={() => void onMicAction({ action: "approve", target_user_id: req.user_id })} className="text-emerald-400 hover:text-emerald-300"><UserCheck className="h-4 w-4" /></button>
                <button type="button" onClick={() => void onMicAction({ action: "reject", target_user_id: req.user_id })} className="text-rose-400 hover:text-rose-300"><UserX className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
