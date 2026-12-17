"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, Save, LogOut, BadgeCheck, Crown, Coins, Gem, Building2, Loader2, Ban } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";
import type { UserProfile } from "@/types/database";

export function ProfileEditor({ initialProfile }: { initialProfile: UserProfile }) {
  const router = useRouter();
  const toast = useToast();
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [displayName, setDisplayName] = useState(initialProfile.display_name);
  const [username, setUsername] = useState(initialProfile.username ?? "");
  const [bio, setBio] = useState(initialProfile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatar_url ?? "");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleAvatarUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("يرجى اختيار ملف صورة صالح فقط."); return; }
    if (file.size > 3 * 1024 * 1024) { toast.error("الحد الأقصى لحجم الصورة هو 3 ميجابايت."); return; }
    setUploadingAvatar(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "jpg";
      const filePath = `${profile.id}/avatar-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file, { upsert: true });
      if (uploadError) throw new Error(uploadError.message);
      const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      setAvatarUrl(publicUrlData.publicUrl);
      toast.success("تم رفع الصورة بنجاح. اضغط حفظ التعديلات لاعتمادها.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "فشل رفع الصورة الشخصية.");
    } finally { setUploadingAvatar(false); }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: displayName, username: username || null, bio, avatar_url: avatarUrl || null }),
      });
      const payload = (await response.json()) as { profile?: UserProfile; error?: string };
      if (!response.ok || !payload.profile) throw new Error(payload.error || "تعذر حفظ التغييرات.");
      setProfile((prev) => ({ ...prev, ...payload.profile }));
      toast.success("تم تحديث ملفك الشخصي بنجاح.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "حدث خطأ أثناء الحفظ.");
    } finally { setSaving(false); }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.info("تم تسجيل الخروج.");
    router.push("/auth");
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {profile.is_banned && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-200">
          <Ban className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div><p className="text-sm font-bold">هذا الحساب محظور حالياً</p><p className="mt-1 text-xs text-rose-300">السبب: {profile.ban_reason || "مخالفة شروط الاستخدام."}</p></div>
        </div>
      )}
      <div className="rounded-3xl border border-white/10 bg-[#121423] p-6">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0">
              <img src={avatarUrl || "/icons/icon-192.svg"} alt={profile.display_name} className="h-full w-full rounded-2xl object-cover ring-2 ring-pink-500/40" />
              <label htmlFor="avatar-upload" className="absolute -bottom-2 -end-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-pink-500 text-white shadow-lg transition hover:bg-pink-400">
                {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              </label>
              <input id="avatar-upload" type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-extrabold text-white">{profile.display_name}</h1>
                {profile.is_verified && <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300"><BadgeCheck className="h-3.5 w-3.5" /> موثق</span>}
                {profile.vip_level > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300"><Crown className="h-3.5 w-3.5" /> VIP {profile.vip_level}</span>}
                <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-bold text-violet-300">Lv.{profile.level}</span>
              </div>
              <p className="text-xs text-slate-400" dir="ltr">@{profile.username || "user"}</p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
                <span><strong className="text-white">{profile.followers_count}</strong> متابع</span>
                <span><strong className="text-white">{profile.following_count}</strong> يتابع</span>
                {profile.agency && <span className="inline-flex items-center gap-1 text-emerald-300"><Building2 className="h-3.5 w-3.5" /> وكالة {profile.agency.name}</span>}
              </div>
            </div>
          </div>
          <button type="button" onClick={handleSignOut} disabled={signingOut} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-rose-500/15 hover:text-rose-300">
            {signingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />} تسجيل الخروج
          </button>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300"><Coins className="h-5 w-5" /></div><div><p className="text-xs text-amber-200/80">رصيد العملات</p><p className="text-lg font-extrabold text-amber-300">{profile.coins_balance.toLocaleString("ar-EG")}</p></div></div>
          <div className="flex items-center gap-3 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300"><Gem className="h-5 w-5" /></div><div><p className="text-xs text-cyan-200/80">رصيد الألماس</p><p className="text-lg font-extrabold text-cyan-300">{profile.diamonds_balance.toLocaleString("ar-EG")}</p></div></div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-white/10 bg-[#121423] p-6">
        <h2 className="text-base font-bold text-white">تعديل الملف الشخصي</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div><label htmlFor="profile-display-name" className="mb-1.5 block text-xs font-semibold text-slate-300">الاسم الظاهر</label><input id="profile-display-name" type="text" required minLength={2} maxLength={40} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white focus:border-pink-500 focus:outline-none" /></div>
          <div><label htmlFor="profile-username" className="mb-1.5 block text-xs font-semibold text-slate-300">اسم المستخدم</label><input id="profile-username" type="text" dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ahmed_live" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white focus:border-pink-500 focus:outline-none" /></div>
        </div>
        <div><label htmlFor="profile-avatar-url" className="mb-1.5 block text-xs font-semibold text-slate-300">رابط الصورة الشخصية</label><input id="profile-avatar-url" type="url" dir="ltr" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white focus:border-pink-500 focus:outline-none" /></div>
        <div><label htmlFor="profile-bio" className="mb-1.5 block text-xs font-semibold text-slate-300">النبذة التعريفية</label><textarea id="profile-bio" rows={3} maxLength={240} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white focus:border-pink-500 focus:outline-none" /><p className="mt-1 text-end text-[11px] text-slate-500">{bio.length} / 240</p></div>
        <div className="flex justify-end"><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:opacity-90 disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} حفظ التعديلات</button></div>
      </form>
    </div>
  );
}
