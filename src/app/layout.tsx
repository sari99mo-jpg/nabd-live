import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AppSettings, UserProfile } from "@/types/database";
import { AppShell } from "@/components/layout/AppShell";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import { ToastProvider } from "@/components/ui/ToastProvider";

const cairo = Cairo({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700", "800"], display: "swap" });

export const metadata: Metadata = {
  title: "نبض لايف | منصة البث المباشر والغرف الصوتية",
  description: "منصة بث مباشر، غرف صوتية، تحديات PK، وهدايا تفاعلية فورية باللغة العربية.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "نبض لايف" },
  icons: { icon: "/icons/icon-192.svg", apple: "/icons/icon-192.svg" },
};

export const viewport: Viewport = { themeColor: "#ec4899", width: "device-width", initialScale: 1, maximumScale: 1, viewportFit: "cover" };

async function getLayoutContext(): Promise<{ appName: string; currentUser: UserProfile | null }> {
  let appName = "نبض لايف";
  let currentUser: UserProfile | null = null;
  try {
    const supabase = await createServerSupabaseClient();
    const { data: settings } = await supabase.from("app_settings").select("app_name").eq("id", 1).maybeSingle<Pick<AppSettings, "app_name">>();
    if (settings?.app_name) appName = settings.app_name;
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase.from("users").select("*").eq("id", user.id).maybeSingle<UserProfile>();
      if (profile) currentUser = profile;
    }
  } catch {}
  return { appName, currentUser };
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { appName, currentUser } = await getLayoutContext();
  return (
    <html lang="ar" dir="rtl" className="dark">
      <body className={`${cairo.className} bg-[#09090f] antialiased`}>
        <ToastProvider>
          <AppShell appName={appName} currentUser={currentUser}>{children}</AppShell>
          <PwaRegistrar />
        </ToastProvider>
      </body>
    </html>
  );
}
