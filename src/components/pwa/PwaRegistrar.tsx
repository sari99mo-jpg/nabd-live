"use client";

import { useEffect, useState } from "react";
import { Download, Share, X, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_STORAGE_KEY = "nabd_pwa_prompt_dismissed_at";
const DISMISS_DURATION_MS = 1000 * 60 * 60 * 24 * 3;

export function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    const standaloneMatch =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standaloneMatch);
    if (standaloneMatch) return;

    const dismissedAtRaw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (dismissedAtRaw) {
      const dismissedAt = Number(dismissedAtRaw);
      if (Number.isFinite(dismissedAt) && Date.now() - dismissedAt < DISMISS_DURATION_MS) return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    if (isIos && isSafari) {
      setIsIosSafari(true);
      setShowBanner(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };
    const onInstalled = () => { setDeferredPrompt(null); setShowBanner(false); };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") { setShowBanner(false); setDeferredPrompt(null); }
  };

  const handleDismiss = () => {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    setShowBanner(false);
  };

  if (isStandalone || !showBanner) return null;

  return (
    <div role="region" aria-label="تثبيت التطبيق" className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md rounded-2xl border border-pink-500/30 bg-[#141524]/95 p-4 shadow-2xl shadow-pink-500/10 backdrop-blur-xl md:bottom-6 md:inset-x-auto md:end-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-violet-600 text-white shadow-lg">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-white">ثبّت تطبيق نبض لايف على جهازك</h3>
          {isIosSafari ? (
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              اضغط <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 font-semibold text-pink-300"><Share className="h-3 w-3" /> مشاركة</span> ثم <strong className="text-white">إضافة إلى الشاشة الرئيسية</strong>.
            </p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-slate-300">وصول فوري للبث المباشر والغرف الصوتية وإشعارات الهدايا.</p>
          )}
          {!isIosSafari && deferredPrompt && (
            <div className="mt-3 flex items-center gap-2">
              <button type="button" onClick={handleInstallClick} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90">
                <Download className="h-3.5 w-3.5" /> تثبيت الآن
              </button>
              <button type="button" onClick={handleDismiss} className="rounded-xl px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-white/5 hover:text-white">لاحقاً</button>
            </div>
          )}
        </div>
        <button type="button" onClick={handleDismiss} aria-label="إغلاق" className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
