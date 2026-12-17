"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Compass, Radio, Wallet, User, ShieldCheck, Coins, Gem, LogIn } from "lucide-react";
import type { UserProfile } from "@/types/database";

interface AppShellProps {
  children: ReactNode;
  appName: string;
  currentUser: UserProfile | null;
}

const NAV_ITEMS = [
  { href: "/", label: "استكشاف", icon: Compass, requiresAdmin: false },
  { href: "/wallet", label: "المحفظة", icon: Wallet, requiresAdmin: false },
  { href: "/profile", label: "حسابي", icon: User, requiresAdmin: false },
  { href: "/admin", label: "الإدارة", icon: ShieldCheck, requiresAdmin: true },
];

export function AppShell({ children, appName, currentUser }: AppShellProps) {
  const pathname = usePathname();
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.requiresAdmin || currentUser?.role === "admin");

  if (pathname.startsWith("/room/")) {
    return <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#09090f] text-slate-100">{children}</div>;
  }

  return (
    <div className="flex min-h-dvh w-full max-w-full overflow-x-clip bg-[#09090f] text-slate-100">
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-e md:border-white/10 md:bg-[#0e101b]">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 via-fuchsia-500 to-violet-600 shadow-lg shadow-pink-500/20">
            <Radio className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold text-white">{appName}</p>
            <p className="text-[11px] text-pink-400">بث مباشر بدون حدود</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1.5 p-4" aria-label="التنقل الرئيسي">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition ${isActive ? "bg-gradient-to-r from-pink-500/20 to-violet-500/15 text-pink-300 ring-1 ring-pink-500/30" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
                <Icon className="h-5 w-5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-4">
          {currentUser ? (
            <Link href="/profile" className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 transition hover:bg-white/10">
              <img src={currentUser.avatar_url || "/icons/icon-192.svg"} alt={currentUser.display_name} className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-pink-500/40" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{currentUser.display_name}</p>
                <p className="text-xs text-slate-400">Lv.{currentUser.level} • VIP {currentUser.vip_level}</p>
              </div>
            </Link>
          ) : (
            <Link href="/auth" className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-pink-500/20 transition hover:opacity-90">
              <LogIn className="h-4 w-4" /> تسجيل الدخول
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-[#09090f]/85 px-4 backdrop-blur-xl md:px-6">
          <div className="flex items-center gap-2.5 md:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-violet-600">
              <Radio className="h-4 w-4 text-white" />
            </div>
            <span className="text-base font-extrabold text-white">{appName}</span>
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-medium text-slate-400">أهلاً بك في مجتمع البث المباشر العربي</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {currentUser ? (
              <>
                <Link href="/wallet" className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20">
                  <Coins className="h-3.5 w-3.5" />
                  <span>{currentUser.coins_balance.toLocaleString("ar-EG")}</span>
                </Link>
                <Link href="/wallet" className="hidden items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/20 sm:inline-flex">
                  <Gem className="h-3.5 w-3.5" />
                  <span>{currentUser.diamonds_balance.toLocaleString("ar-EG")}</span>
                </Link>
                <Link href="/profile" className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full ring-2 ring-pink-500/40 md:hidden">
                  <img src={currentUser.avatar_url || "/icons/icon-192.svg"} alt={currentUser.display_name} className="h-full w-full object-cover" />
                </Link>
              </>
            ) : (
              <Link href="/auth" className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90">
                <LogIn className="h-3.5 w-3.5" /> دخول
              </Link>
            )}
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 md:px-6 md:pb-8">{children}</main>
      </div>

      <nav aria-label="التنقل السفلي" className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-white/10 bg-[#0e101b]/95 px-2 backdrop-blur-xl md:hidden">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={`flex min-w-[60px] flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition ${isActive ? "text-pink-400" : "text-slate-400 hover:text-white"}`}>
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
