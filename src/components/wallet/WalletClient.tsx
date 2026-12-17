"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Coins, Gem, ArrowLeftRight, Banknote, Sparkles, Loader2, Clock } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import type { TransactionRecord } from "@/types/database";

const TOPUP_PACKAGES = [
  { coins: 500, label: "باقة البداية", priceLabel: "مجاني (تجريبي)" },
  { coins: 2000, label: "باقة الدعم", priceLabel: "مجاني (تجريبي)" },
  { coins: 5000, label: "باقة كبار الشخصيات", priceLabel: "مجاني (تجريبي)" },
  { coins: 15000, label: "باقة الملوك", priceLabel: "مجاني (تجريبي)" },
];

const TX_TYPE_LABELS: Record<TransactionRecord["tx_type"], string> = {
  topup: "شحن رصيد", gift_sent: "هدية مرسلة", gift_received: "هدية مستلمة",
  withdrawal: "تحويل / سحب", admin_adjustment: "تعديل إداري", agency_commission: "عمولة وكالة",
};

const TX_STATUS_LABELS: Record<TransactionRecord["status"], string> = { completed: "مكتمل", pending: "قيد المراجعة", rejected: "مرفوض" };

export function WalletClient({ initialCoins, initialDiamonds, minWithdrawalDiamonds, initialTransactions }: {
  initialCoins: number; initialDiamonds: number; minWithdrawalDiamonds: number; initialTransactions: TransactionRecord[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [coins, setCoins] = useState(initialCoins);
  const [diamonds, setDiamonds] = useState(initialDiamonds);
  const [transactions, setTransactions] = useState<TransactionRecord[]>(initialTransactions);
  const [withdrawMode, setWithdrawMode] = useState<"convert_to_coins" | "cash_withdrawal">("convert_to_coins");
  const [amountInput, setAmountInput] = useState("");
  const [payoutDetails, setPayoutDetails] = useState("");
  const [loadingTopup, setLoadingTopup] = useState<number | null>(null);
  const [loadingWithdraw, setLoadingWithdraw] = useState(false);

  const reloadWallet = async () => {
    const res = await fetch("/api/wallet");
    if (res.ok) {
      const json = (await res.json()) as { coins_balance: number; diamonds_balance: number; transactions: TransactionRecord[] };
      setCoins(json.coins_balance); setDiamonds(json.diamonds_balance); setTransactions(json.transactions);
      router.refresh();
    }
  };

  const handleTopup = async (packageCoins: number) => {
    setLoadingTopup(packageCoins);
    try {
      const res = await fetch("/api/wallet/topup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ coins: packageCoins }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "تعذر شحن العملات.");
      await reloadWallet();
      toast.success(`تم شحن ${packageCoins.toLocaleString("ar-EG")} عملة بنجاح!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "حدث خطأ أثناء الشحن.");
    } finally { setLoadingTopup(null); }
  };

  const handleWithdrawSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoadingWithdraw(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ diamonds: Math.floor(Number(amountInput)), mode: withdrawMode, payout_details: payoutDetails }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "فشل تنفيذ العملية.");
      setAmountInput(""); setPayoutDetails("");
      await reloadWallet();
      toast.success(withdrawMode === "convert_to_coins" ? "تم تحويل الألماس إلى عملات فوراً." : "تم إرسال طلب السحب للمراجعة.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر إتمام الطلب.");
    } finally { setLoadingWithdraw(false); }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-500/15 to-[#121423] p-6"><div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300"><Coins className="h-6 w-6" /></div><div><p className="text-xs text-amber-200/80">رصيد العملات</p><p className="text-2xl font-extrabold text-amber-300">{coins.toLocaleString("ar-EG")}</p></div></div></div>
        <div className="rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/15 to-[#121423] p-6"><div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300"><Gem className="h-6 w-6" /></div><div><p className="text-xs text-cyan-200/80">رصيد الألماس</p><p className="text-2xl font-extrabold text-cyan-300">{diamonds.toLocaleString("ar-EG")}</p></div></div></div>
      </div>

      <section className="rounded-3xl border border-white/10 bg-[#121423] p-6">
        <div className="mb-4 flex items-center gap-2"><Sparkles className="h-5 w-5 text-amber-400" /><h2 className="text-base font-bold text-white">شحن العملات (تجريبي)</h2></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TOPUP_PACKAGES.map((pkg) => (
            <button key={pkg.coins} type="button" disabled={loadingTopup !== null} onClick={() => void handleTopup(pkg.coins)} className="flex flex-col items-start gap-2 rounded-2xl border border-white/10 bg-[#09090f] p-4 text-start transition hover:border-amber-400/50 disabled:opacity-50">
              <span className="text-xs text-slate-400">{pkg.label}</span>
              <div className="flex items-center gap-1.5 text-lg font-extrabold text-amber-300"><Coins className="h-5 w-5" /> {pkg.coins.toLocaleString("ar-EG")}</div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">{loadingTopup === pkg.coins && <Loader2 className="h-3 w-3 animate-spin" />} {pkg.priceLabel}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#121423] p-6">
        <h2 className="mb-4 text-base font-bold text-white">تحويل وسحب الألماس</h2>
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-[#09090f] p-1.5 sm:max-w-md">
          <button type="button" onClick={() => setWithdrawMode("convert_to_coins")} className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold ${withdrawMode === "convert_to_coins" ? "bg-cyan-500 text-slate-950" : "text-slate-400"}`}><ArrowLeftRight className="h-4 w-4" /> تحويل إلى عملات</button>
          <button type="button" onClick={() => setWithdrawMode("cash_withdrawal")} className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold ${withdrawMode === "cash_withdrawal" ? "bg-cyan-500 text-slate-950" : "text-slate-400"}`}><Banknote className="h-4 w-4" /> طلب سحب</button>
        </div>
        <form onSubmit={handleWithdrawSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label htmlFor="withdraw-diamonds" className="mb-1.5 block text-xs font-semibold text-slate-300">كمية الألماس {withdrawMode === "cash_withdrawal" ? `(الحد الأدنى ${minWithdrawalDiamonds})` : "(1 ألماسة = 1 عملة)"}</label><input id="withdraw-diamonds" type="number" required min={withdrawMode === "cash_withdrawal" ? minWithdrawalDiamonds : 1} max={Math.max(1, diamonds)} value={amountInput} onChange={(e) => setAmountInput(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white" /></div>
            {withdrawMode === "cash_withdrawal" && <div><label htmlFor="payout-details" className="mb-1.5 block text-xs font-semibold text-slate-300">بيانات الاستلام</label><input id="payout-details" type="text" required minLength={5} value={payoutDetails} onChange={(e) => setPayoutDetails(e.target.value)} placeholder="رقم الآيبان أو المحفظة..." className="w-full rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm text-white" /></div>}
          </div>
          <button type="submit" disabled={loadingWithdraw || diamonds <= 0} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-xs font-bold text-slate-950 disabled:opacity-50">{loadingWithdraw && <Loader2 className="h-4 w-4 animate-spin" />} {withdrawMode === "convert_to_coins" ? "تحويل فوري" : "إرسال طلب السحب"}</button>
        </form>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#121423] p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-base font-bold text-white">سجل المعاملات</h2><span className="text-xs text-slate-400">آخر {transactions.length} عملية</span></div>
        {transactions.length === 0 ? <div className="flex flex-col items-center py-10 text-xs text-slate-400"><Clock className="mb-2 h-8 w-8 text-slate-500" /> لا توجد معاملات.</div> : (
          <div className="space-y-2.5">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex flex-col justify-between gap-2 rounded-2xl border border-white/10 bg-[#09090f] p-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white">{TX_TYPE_LABELS[tx.tx_type]}</span><span className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${tx.status === "completed" ? "bg-emerald-500/15 text-emerald-300" : tx.status === "pending" ? "bg-amber-500/15 text-amber-300" : "bg-rose-500/15 text-rose-300"}`}>{TX_STATUS_LABELS[tx.status]}</span></div>
                  <p className="truncate text-xs text-slate-300">{tx.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs font-extrabold">
                  {tx.coins_delta !== 0 && <span className={tx.coins_delta > 0 ? "text-amber-300" : "text-rose-300"}>{tx.coins_delta > 0 ? `+${tx.coins_delta}` : tx.coins_delta} عملة</span>}
                  {tx.diamonds_delta !== 0 && <span className={tx.diamonds_delta > 0 ? "text-cyan-300" : "text-rose-300"}>{tx.diamonds_delta > 0 ? `+${tx.diamonds_delta}` : tx.diamonds_delta} ألماسة</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
