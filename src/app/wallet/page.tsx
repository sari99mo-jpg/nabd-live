import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { TransactionRecord } from "@/types/database";
import { WalletClient } from "@/components/wallet/WalletClient";

export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?redirect=/wallet");

  const [{ data: profile }, { data: transactions }, { data: settings }] = await Promise.all([
    supabase.from("users").select("coins_balance, diamonds_balance").eq("id", user.id).maybeSingle(),
    supabase.from("transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("app_settings").select("min_withdrawal_diamonds").eq("id", 1).maybeSingle(),
  ]);

  return (
    <WalletClient
      initialCoins={profile?.coins_balance ?? 0}
      initialDiamonds={profile?.diamonds_balance ?? 0}
      minWithdrawalDiamonds={settings?.min_withdrawal_diamonds ?? 1000}
      initialTransactions={(transactions as TransactionRecord[] | null) ?? []}
    />
  );
}
