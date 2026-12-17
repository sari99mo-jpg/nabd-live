"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Users, Radio, Coins, Gem, ShieldAlert, Building2, Gift as GiftIcon, Settings, Search, BadgeCheck, Ban, PowerOff, Plus, Loader2, CheckCircle2, AlertCircle, BarChart3 } from "lucide-react";
import type { Agency, AppSettings, Gift, GiftAnimationType, ReportRecord, ReportStatus, Room, UserProfile } from "@/types/database";
import { AdminGrowthChart, type GrowthPoint } from "./AdminGrowthChart";

type AdminTab = "stats" | "users" | "agencies" | "rooms" | "reports" | "gifts" | "settings";
interface AdminReportRow extends ReportRecord {
  reporter?: { id: string; display_name: string } | null;
  reported_user?: { id: string; display_name: string } | null;
  room?: { id: string; title: string } | null;
}
interface AdminDashboardData {
  stats: { totalUsers: number; activeRoomsCount: number; totalCoins: number; totalDiamonds: number };
  growthChart: GrowthPoint[]; activeRooms: Room[]; agencies: Agency[]; reports: AdminReportRow[]; gifts: Gift[]; settings: AppSettings | null;
}

const TABS: { key: AdminTab; label: string; icon: typeof BarChart3 }[] = [
  { key: "stats", label: "الإحصائيات", icon: BarChart3 },
  { key: "users", label: "المستخدمون", icon: Users },
  { key: "agencies", label: "الوكالات", icon: Building2 },
  { key: "rooms", label: "مراقبة البثوث", icon: Radio },
  { key: "reports", label: "البلاغات", icon: ShieldAlert },
  { key: "gifts", label: "الهدايا", icon: GiftIcon },
  { key: "settings", label: "الإعدادات", icon: Settings },
];

export function AdminDashboardClient({ initialData, initialUsers }: { initialData: AdminDashboardData; initialUsers: UserProfile[] }) {
  const [activeTab, setActiveTab] = useState<AdminTab>("stats");
  const [data, setData] = useState<AdminDashboardData>(initialData);
  const [users, setUsers] = useState<UserProfile[]>(initialUsers);
  const [userSearch, setUserSearch] = useState("");
  const [busy, setBusy] = useState(false);
   text: string } | null>(null);

  const [selectedUserForBalance, setSelectedUserForBalance] = useState<UserProfile | null>(null);
  const [coinsDeltaInput, setCoinsDeltaInput] = useState("0");
  const [diamondsDeltaInput, setDiamondsDeltaInput] = useState("0");
  const [balanceReason, setBalanceReason] = useState("");

  const [banTargetUser, setBanTargetUser] = useState<UserProfile | null>(null);
  const [banHours, setBanHours] = useState("24");
  const [banReason, setBanReason] = useState("");

  const [agencyName, setAgencyName] = useState("");
  const [agencyCode, setAgencyCode] = useState("");
  const [agencyRate, setAgencyRate] = useState("15");

  const [giftName, setGiftName] = useState("");
  const [giftIcon, setGiftIcon] = useState("💎");
  const [giftAnim, setGiftAnim] = useState<GiftAnimationType>("pulse");
  const [giftCoins, setGiftCoins] = useState("100");
  const [giftDiamonds, setGiftDiamonds] = useState("80");

  const [appName, setAppName] = useState(initialData.settings?.app_name ?? "نبض لايف");
  const [logoUrl, setLogoUrl] = useState(initialData.settings?.logo_url ?? "/icons/icon-192.svg");
  const [commissionRate, setCommissionRate] = useState(String(initialData.settings?.commission_rate ?? 20));
  const [minWithdrawal, setMinWithdrawal] = useState(String(initialData.settings?.min_withdrawal_diamonds ?? 1000));
  const [maintenanceMode, setMaintenanceMode] = useState(Boolean(initialData.settings?.maintenance_mode));

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const notify = (type: "success" | "error", text: string) => setFeedback({ type, text });

  const refreshOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (res.ok) setData((await res.json()) as AdminDashboardData);
  }, []);

  const searchUsers = useCallback(async (q: string) => {
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(q)}`);
    if (res.ok) setUsers(((await res.json()) as { users: UserProfile[] }).users);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void searchUsers(userSearch); }, 300);
    return () => window.clearTimeout(timer);
  }, [searchUsers, userSearch]);

  const handleToggleVerify = async (u: UserProfile) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: u.id, action: "toggle_verify", is_verified: !u.is_verified }) });
      if (!res.ok) throw new Error("تعذر تحديث حالة التوثيق.");
      await searchUsers(userSearch);
      notify("success", "تم تحديث حالة توثيق الحساب.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleUnban = async (u: UserProfile) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: u.id, action: "unban" }) });
      if (!res.ok) throw new Error("تعذر فك الحظر.");
      await searchUsers(userSearch);
      notify("success", `تم فك الحظر عن ${u.display_name}.`);
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleBanSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!banTargetUser) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: banTargetUser.id, action: "ban", ban_hours: Number(banHours) || 0, ban_reason: banReason }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تطبيق الحظر.");
      setBanTargetUser(null); setBanReason("");
      await searchUsers(userSearch);
      notify("success", "تم تطبيق الحظر بنجاح.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleAdjustBalanceSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedUserForBalance) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: selectedUserForBalance.id, action: "adjust_balance", coins_delta: Number(coinsDeltaInput) || 0, diamonds_delta: Number(diamondsDeltaInput) || 0, reason: balanceReason }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر تعديل الرصيد.");
      setSelectedUserForBalance(null); setBalanceReason(""); setCoinsDeltaInput("0"); setDiamondsDeltaInput("0");
      await Promise.all([searchUsers(userSearch), refreshOverview()]);
      notify("success", "تم تعديل الرصيد وتسجيل السبب في المعاملات.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleAssignAgency = async (userId: string, agencyId: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: userId, action: "set_agency", agency_id: agencyId || null }) });
      if (!res.ok) throw new Error("تعذر ربط المستخدم بالوكالة.");
      await searchUsers(userSearch);
      notify("success", "تم تحديث وكالة المستخدم.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleCreateAgency = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/agencies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: agencyName, code: agencyCode, commission_rate: Number(agencyRate) }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر إنشاء الوكالة.");
      setAgencyName(""); setAgencyCode("");
      await refreshOverview();
      notify("success", "تمت إضافة الوكالة بنجاح.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleToggleAgency = async (agency: Agency) => {
    setBusy(true);
    try {
      await fetch("/api/admin/agencies", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: agency.id, is_active: !agency.is_active }) });
      await refreshOverview();
    } finally { setBusy(false); }
  };

  const handleTerminateRoom = async (roomId: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/rooms", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room_id: roomId }) });
      if (!res.ok) throw new Error("تعذر إيقاف البث.");
      await refreshOverview();
      notify("success", "تم إيقاف البث المباشر فوراً.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleReportStatus = async (reportId: string, status: ReportStatus) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/reports", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ report_id: reportId, status }) });
      if (!res.ok) throw new Error("تعذر تحديث البلاغ.");
      await refreshOverview();
      notify("success", "تم تحديث حالة البلاغ.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleCreateGift = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/gifts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: giftName, icon_url: giftIcon, animation_type: giftAnim, coins_price: Number(giftCoins), diamonds_value: Number(giftDiamonds) }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر إضافة الهدية.");
      setGiftName("");
      await refreshOverview();
      notify("success", "تمت إضافة الهدية الجديدة.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  const handleToggleGift = async (gift: Gift) => {
    setBusy(true);
    try {
      await fetch("/api/admin/gifts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: gift.id, is_active: !gift.is_active }) });
      await refreshOverview();
    } finally { setBusy(false); }
  };

  const handleSaveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ app_name: appName, logo_url: logoUrl, commission_rate: Number(commissionRate), min_withdrawal_diamonds: Number(minWithdrawal), maintenance_mode: maintenanceMode }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر حفظ الإعدادات.");
      await refreshOverview();
      notify("success", "تم حفظ إعدادات المنصة العامة.");
    } catch (err) { notify("error", err instanceof Error ? err.message : "خطأ غير متوقع."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">لوحة التحكم الإدارية</h1>
          <p className="text-xs text-slate-400">إدارة المستخدمين، الوكالات، البثوث الحية، البلاغات، الهدايا وإعدادات المنصة</p>
        </div>
        {busy && <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-300"><Loader2 className="h-4 w-4 animate-spin" /> جاري التحديث...</span>}
      </div>

      {feedback && (
        <div role="status" className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-semibold ${feedback.type === "success" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : "border-rose-500/30 bg-rose-500/10 text-rose-200"}`}>
          {feedback.type === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button key={tab.key} type="button" onClick={() => setActiveTab(tab.key)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${activeTab === tab.key ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white shadow" : "border border-white/10 bg-[#121423] text-slate-300 hover:bg-white/5"}`}>
              <Icon className="h-4 w-4" /> {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "stats" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#121423] p-5"><p className="text-xs text-slate-400">إجمالي المستخدمين</p><p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-white"><Users className="h-5 w-5 text-pink-400" /> {data.stats.totalUsers.toLocaleString("ar-EG")}</p></div>
            <div className="rounded-2xl border border-white/10 bg-[#121423] p-5"><p className="text-xs text-slate-400">الغرف النشطة حالياً</p><p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-emerald-300"><Radio className="h-5 w-5" /> {data.stats.activeRoomsCount.toLocaleString("ar-EG")}</p></div>
            <div className="rounded-2xl border border-white/10 bg-[#121423] p-5"><p className="text-xs text-slate-400">إجمالي العملات المتداولة</p><p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-amber-300"><Coins className="h-5 w-5" /> {data.stats.totalCoins.toLocaleString("ar-EG")}</p></div>
            <div className="rounded-2xl border border-white/10 bg-[#121423] p-5"><p className="text-xs text-slate-400">إجمالي الألماس</p><p className="mt-2 flex items-center gap-2 text-2xl font-extrabold text-cyan-300"><Gem className="h-5 w-5" /> {data.stats.totalDiamonds.toLocaleString("ar-EG")}</p></div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-[#121423] p-5"><h2 className="mb-4 text-base font-bold text-white">النمو اليومي (آخر 7 أيام)</h2><AdminGrowthChart data={data.growthChart} /></div>
        </div>
      )}

      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input type="search" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="ابحث بالاسم أو اسم المستخدم أو البريد..." className="w-full rounded-xl border border-white/10 bg-[#121423] pe-4 ps-10 py-2.5 text-xs text-white focus:border-pink-500 focus:outline-none" />
          </div>
          <div className="space-y-3">
            {users.map((u) => (
              <div key={u.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#121423] p-4 lg:flex-row lg:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <img src={u.avatar_url || "/icons/icon-192.svg"} alt={u.display_name} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-white">{u.display_name}</span>
                      {u.is_verified && <BadgeCheck className="h-4 w-4 text-sky-400" />}
                      {u.is_banned && <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">محظور</span>}
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">{u.role}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-400">عملات: {u.coins_balance} • ألماس: {u.diamonds_balance}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label="الوكالة" value={u.agency_id ?? ""} onChange={(e) => void handleAssignAgency(u.id, e.target.value)} className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-1.5 text-xs text-white">
                    <option value="">بدون وكالة</option>
                    {data.agencies.map((ag) => <option key={ag.id} value={ag.id}>{ag.name}</option>)}
                  </select>
                  <button type="button" onClick={() => void handleToggleVerify(u)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${u.is_verified ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>{u.is_verified ? "إلغاء التوثيق" : "توثيق"}</button>
                  <button type="button" onClick={() => setSelectedUserForBalance(u)} className="rounded-xl bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25">تعديل الرصيد</button>
                  {u.is_banned ? (
                    <button type="button" onClick={() => void handleUnban(u)} className="rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200">فك الحظر</button>
                  ) : (
                    <button type="button" onClick={() => setBanTargetUser(u)} className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-200"><Ban className="h-3.5 w-3.5" /> حظر</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "agencies" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateAgency} className="grid grid-cols-1 gap-3 rounded-3xl border border-white/10 bg-[#121423] p-5 sm:grid-cols-4">
            <input type="text" required value={agencyName} onChange={(e) => setAgencyName(e.target.value)} placeholder="اسم الوكالة" className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <input type="text" required dir="ltr" value={agencyCode} onChange={(e) => setAgencyCode(e.target.value)} placeholder="AG001" className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <input type="number" required min={0} max={80} value={agencyRate} onChange={(e) => setAgencyRate(e.target.value)} placeholder="نسبة العمولة %" className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white"><Plus className="h-4 w-4" /> إضافة وكالة</button>
          </form>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.agencies.map((ag) => (
              <div key={ag.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121423] p-4">
                <div><p className="text-sm font-bold text-white">{ag.name}</p><p className="text-xs text-slate-400">الكود: {ag.code} • العمولة: {ag.commission_rate}%</p></div>
                <button type="button" onClick={() => void handleToggleAgency(ag)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${ag.is_active ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>{ag.is_active ? "مفعلة" : "معطلة"}</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "rooms" && (
        <div className="space-y-3">
          {data.activeRooms.length === 0 ? <p className="rounded-2xl border border-white/10 bg-[#121423] p-8 text-center text-xs text-slate-400">لا توجد غرف بث نشطة حالياً.</p> : data.activeRooms.map((rm) => (
            <div key={rm.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#121423] p-4 sm:flex-row sm:items-center">
              <div><p className="text-sm font-bold text-white">{rm.title}</p><p className="text-xs text-slate-400">المذيع: {rm.host?.display_name} • النوع: {rm.room_type} • المشاهدون: {rm.viewer_count}</p></div>
              <button type="button" onClick={() => void handleTerminateRoom(rm.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"><PowerOff className="h-4 w-4" /> إيقاف البث فوراً</button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "reports" && (
        <div className="space-y-3">
          {data.reports.length === 0 ? <p className="rounded-2xl border border-white/10 bg-[#121423] p-8 text-center text-xs text-slate-400">لا توجد بلاغات مسجلة.</p> : data.reports.map((rep) => (
            <div key={rep.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#121423] p-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">{rep.reason}</p>
                <p className="text-xs text-slate-400">المُبلِّغ: {rep.reporter?.display_name ?? "-"} • ضد: {rep.reported_user?.display_name ?? rep.room?.title ?? "-"}</p>
                {rep.details && <p className="text-xs text-slate-300">{rep.details}</p>}
              </div>
              <select aria-label="حالة البلاغ" value={rep.status} onChange={(e) => void handleReportStatus(rep.id, e.target.value as ReportStatus)} className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-xs font-bold text-white">
                <option value="open">مفتوح</option><option value="reviewing">قيد المراجعة</option><option value="resolved">تمت المعالجة</option><option value="dismissed">مرفوض</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {activeTab === "gifts" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateGift} className="grid grid-cols-1 gap-3 rounded-3xl border border-white/10 bg-[#121423] p-5 sm:grid-cols-6">
            <input type="text" required value={giftName} onChange={(e) => setGiftName(e.target.value)} placeholder="اسم الهدية" className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <input type="text" required value={giftIcon} onChange={(e) => setGiftIcon(e.target.value)} placeholder="أيقونة أو رابط" className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <select value={giftAnim} onChange={(e) => setGiftAnim(e.target.value as GiftAnimationType)} className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white">
              <option value="pulse">نبض</option><option value="burst">انفجار</option><option value="luxury">فاخر</option><option value="rocket">صاروخ</option>
            </select>
            <input type="number" required min={1} value={giftCoins} onChange={(e) => setGiftCoins(e.target.value)} placeholder="العملات" className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <input type="number" required min={0} value={giftDiamonds} onChange={(e) => setGiftDiamonds(e.target.value)} placeholder="الألماس" className="rounded-xl border border-white/10 bg-[#09090f] px-3 py-2.5 text-xs text-white" />
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-4 py-2.5 text-xs font-bold text-white"><Plus className="h-4 w-4" /> إضافة</button>
          </form>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.gifts.map((gift) => (
              <div key={gift.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121423] p-4">
                <div className="flex items-center gap-3"><span className="text-3xl">{gift.icon_url}</span><div><p className="text-sm font-bold text-white">{gift.name}</p><p className="text-xs text-slate-400">{gift.coins_price} عملة • {gift.diamonds_value} ألماسة</p></div></div>
                <button type="button" onClick={() => void handleToggleGift(gift)} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${gift.is_active ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>{gift.is_active ? "مفعلة" : "معطلة"}</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "settings" && (
        <form onSubmit={handleSaveSettings} className="max-w-2xl space-y-4 rounded-3xl border border-white/10 bg-[#121423] p-6">
          <div><label className="mb-1.5 block text-xs font-semibold text-slate-300">اسم التطبيق</label><input type="text" required value={appName} onChange={(e) => setAppName(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-2.5 text-sm text-white" /></div>
          <div><label className="mb-1.5 block text-xs font-semibold text-slate-300">رابط الشعار</label><input type="text" dir="ltr" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-2.5 text-sm text-white" /></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="mb-1.5 block text-xs font-semibold text-slate-300">نسبة عمولة المنصة (%)</label><input type="number" required min={0} max={100} value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-2.5 text-sm text-white" /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-slate-300">الحد الأدنى لسحب الألماس</label><input type="number" required min={1} value={minWithdrawal} onChange={(e) => setMinWithdrawal(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-2.5 text-sm text-white" /></div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-200"><input type="checkbox" checked={maintenanceMode} onChange={(e) => setMaintenanceMode(e.target.checked)} className="h-4 w-4 rounded accent-pink-500" /> تفعيل وضع الصيانة</label>
          <button type="submit" className="rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 px-6 py-3 text-xs font-bold text-white">حفظ الإعدادات</button>
        </form>
      )}

      {selectedUserForBalance && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={handleAdjustBalanceSubmit} className="w-full max-w-md space-y-4 rounded-3xl border border-white/10 bg-[#121423] p-6">
            <h3 className="text-base font-bold text-white">تعديل رصيد: {selectedUserForBalance.display_name}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="mb-1 block text-xs text-slate-300">العملات (+ أو -)</label><input type="number" value={coinsDeltaInput} onChange={(e) => setCoinsDeltaInput(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-sm text-white" /></div>
              <div><label className="mb-1 block text-xs text-slate-300">الألماس (+ أو -)</label><input type="number" value={diamondsDeltaInput} onChange={(e) => setDiamondsDeltaInput(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-sm text-white" /></div>
            </div>
            <div><label className="mb-1 block text-xs text-slate-300">السبب</label><input type="text" required minLength={3} value={balanceReason} onChange={(e) => setBalanceReason(e.target.value)} placeholder="مثال: مكافأة مسابقة" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-sm text-white" /></div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedUserForBalance(null)} className="rounded-xl px-4 py-2 text-xs text-slate-300 hover:bg-white/10">إلغاء</button>
              <button type="submit" className="rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950">اعتماد التعديل</button>
            </div>
          </form>
        </div>
      )}

      {banTargetUser && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form onSubmit={handleBanSubmit} className="w-full max-w-md space-y-4 rounded-3xl border border-white/10 bg-[#121423] p-6">
            <h3 className="text-base font-bold text-white">حظر المستخدم: {banTargetUser.display_name}</h3>
            <div><label className="mb-1 block text-xs text-slate-300">المدة بالساعات (0 للدائم)</label><input type="number" min={0} value={banHours} onChange={(e) => setBanHours(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-sm text-white" /></div>
            <div><label className="mb-1 block text-xs text-slate-300">سبب الحظر</label><input type="text" required minLength={3} value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder="مثال: محتوى مخالف" className="w-full rounded-xl border border-white/10 bg-[#09090f] px-3 py-2 text-sm text-white" /></div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBanTargetUser(null)} className="rounded-xl px-4 py-2 text-xs text-slate-300 hover:bg-white/10">إلغاء</button>
              <button type="submit" className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white">تأكيد الحظر</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
