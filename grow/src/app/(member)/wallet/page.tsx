import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateTime, money } from "@/lib/format";
import { Empty, Notice, PageHeader, Section, StatCard, StatusBadge } from "@/components/ui";
import { TxTable } from "@/components/TxTable";
import { maskIban } from "@/lib/iban";
import { WITHDRAWAL_COLUMNS, type TxRow, type WalletRow, type WithdrawalRow } from "@/lib/types";

export const metadata = { title: "المحفظة · Wallet" };

export default async function WalletPage({ searchParams }: { searchParams: Promise<{ withdrawal?: string }> }) {
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();
  const { withdrawal } = await searchParams;
  const [{ data: w }, { data: txs }, { data: reqs }, { data: s }] = await Promise.all([
    supabase.from("wallets").select("*").eq("user_id", profile.id).single<WalletRow>(),
    supabase.from("wallet_transactions").select("*").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(10).returns<TxRow[]>(),
    supabase.from("withdrawal_requests").select(WITHDRAWAL_COLUMNS).eq("user_id", profile.id).order("created_at", { ascending: false }).returns<WithdrawalRow[]>(),
    supabase.from("platform_settings").select("min_withdrawal").single<{ min_withdrawal: number }>(),
  ]);
  const min = Number(s?.min_withdrawal ?? 10);
  const canWithdraw = Number(w?.available_balance ?? 0) >= min && profile.status === "active";

  return (
    <>
      <PageHeader title={t.wallet.title}
        subtitle={`${t.wallet.minNotice}: ${money(min, locale)}`}
        actions={canWithdraw
          ? <Link href="/wallet/withdraw" className="btn-primary">{t.wallet.withdraw}</Link>
          : <span className="btn-primary pointer-events-none opacity-50" aria-disabled="true">{t.wallet.withdraw}</span>} />
      {withdrawal && <div className="mb-4"><Notice tone="success">{t.withdraw.success}</Notice></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label={t.wallet.available} value={money(w?.available_balance, locale)} tone="brand" />
        <StatCard label={t.wallet.pending} value={money(w?.pending_balance, locale)} tone="amber" />
        <StatCard label={t.wallet.held} value={money(w?.held_balance, locale)} />
        <StatCard label={t.wallet.earned} value={money(w?.total_earned, locale)} />
        <StatCard label={t.wallet.withdrawn} value={money(w?.total_withdrawn, locale)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Section title={t.wallet.history} actions={<Link className="text-sm font-semibold text-brand-700" href="/wallet/transactions">{t.dashboard.viewAll}</Link>}>
          {(txs ?? []).length ? <TxTable rows={txs!} t={t} locale={locale} /> : <Empty>{t.wallet.noTx}</Empty>}
        </Section>
        <Section title={t.wallet.requests}>
          {(reqs ?? []).length === 0 ? <Empty>{t.wallet.noRequests}</Empty> : (
            <ul className="space-y-3">
              {reqs!.map((r) => (
                <li key={r.id} className="rounded-xl border border-slate-100 p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="ltr text-base font-black">{money(r.amount, locale)}</span>
                    <StatusBadge status={r.status} labels={t.status.withdrawal} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{r.bank_name} · <span className="ltr">{maskIban(r.iban_last4)}</span></p>
                  <p className="text-xs text-slate-500">{dateTime(r.created_at, locale)}</p>
                  {r.status === "rejected" && r.rejection_reason && <p className="mt-2 text-xs text-rose-700">{t.common.reason}: {r.rejection_reason}</p>}
                  {r.status === "paid" && r.payment_reference && <p className="mt-2 text-xs text-brand-700">{t.withdraw.reference}: <span className="ltr">{r.payment_reference}</span></p>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
