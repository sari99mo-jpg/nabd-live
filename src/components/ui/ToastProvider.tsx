"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";
interface ToastItem { id: string; kind: ToastKind; message: string; }
interface ToastContextValue { success: (message: string) => void; error: (message: string) => void; info: (message: string) => void; }

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: string) => { setItems((prev) => prev.filter((t) => t.id !== id)); }, []);
  const push = useCallback((kind: ToastKind, message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => dismiss(id), 4000);
  }, [dismiss]);

  const value = useMemo<ToastContextValue>(() => ({
    success: (m) => push("success", m), error: (m) => push("error", m), info: (m) => push("info", m),
  }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 top-4 z-[100] mx-auto flex max-w-md flex-col gap-2">
        {items.map((item) => (
          <div key={item.id} role="status" className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-semibold shadow-2xl backdrop-blur-xl ${item.kind === "success" ? "border-emerald-500/40 bg-[#0f1f1a]/95 text-emerald-100" : item.kind === "error" ? "border-rose-500/40 bg-[#231018]/95 text-rose-100" : "border-sky-500/40 bg-[#111829]/95 text-sky-100"}`}>
            {item.kind === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />}
            {item.kind === "error" && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
            {item.kind === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />}
            <span className="min-w-0 flex-1 leading-relaxed">{item.message}</span>
            <button type="button" onClick={() => dismiss(item.id)} aria-label="إغلاق" className="rounded-lg p-0.5 opacity-70 hover:bg-white/10 hover:opacity-100"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
