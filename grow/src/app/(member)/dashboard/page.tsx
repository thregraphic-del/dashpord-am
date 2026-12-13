import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { money, num, dateTime } from "@/lib/format";
import { Notice, PageHeader, Section, StatCard, StatusBadge, Empty } from "@/components/ui";
import { ASSIGNMENT_SELECT, isOpenAssignment, type AssignmentRow, type TxRow, type WalletRow, type WithdrawalRow, WITHDRAWAL_COLUMNS } from "@/lib/types";

export const metadata = { title: "لوحتي · Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();
  const { welcome } = await searchParams;

  const [{ data: assignments }, { data: wallet }, { data: txs }, { data: withdrawals }, { data: settings }] = await Promise.all([
    supabase.from("task_assignments").select(ASSIGNMENT_SELECT).eq("user_id", profile.id).order("assigned_at", { ascending: false }).returns<AssignmentRow[]>(),
    supabase.from("wallets").select("*").eq("user_id", profile.id).single<WalletRow>(),
    supabase.from("wallet_transactions").select("*").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(5).returns<TxRow[]>(),
    supabase.from("withdrawal_requests").select(WITHDRAWAL_COLUMNS).eq("user_id", profile.id).order("created_at", { ascending: false }).limit(3).returns<WithdrawalRow[]>(),
    supabase.from("platform_settings").select("min_withdrawal").single<{ min_withdrawal: number }>(),
  ]);

  const list = assignments ?? [];
  const open = list.filter((a) => isOpenAssignment(a));
  const submitted = list.filter((a) => a.task_submissions);
  const accepted = submitted.filter((a) => a.task_submissions?.status === "accepted");
  const rejected = submitted.filter((a) => a.task_submissions?.status === "rejected");
  const minW = Number(settings?.min_withdrawal ?? 10);
  const available = Number(wallet?.available_balance ?? 0);

  return (
    <>
      <PageHeader
        title={`${t.dashboard.welcome}، ${profile.full_name.split(" ")[0]}`}
        subtitle={<span className="flex flex-wrap items-center gap-2">
          {t.dashboard.memberNo}: <b className="ltr text-slate-700">{profile.member_no}</b> ·
          {t.dashboard.accountStatus}: <StatusBadge status={profile.status} labels={t.status.account} />
        </span>}
      />
      <div className="mb-6 space-y-3">
        {welcome && <Notice tone="success">{t.auth.verified}</Notice>}
        {profile.status === "pending_review" && <Notice tone="warn">{t.dashboard.pendingReviewNotice}</Notice>}
        {profile.status === "suspended" && <Notice tone="error">{t.dashboard.suspendedNotice}{profile.status_reason ? ` — ${profile.status_reason}` : ""}</Notice>}
        {available >= minW && profile.status === "active" && (
          <Notice tone="success">
            <span className="flex flex-wrap items-center justify-between gap-2">
              {t.dashboard.canWithdraw}
              <Link href="/wallet/withdraw" className="btn-primary btn-sm">{t.dashboard.requestWithdrawal}</Link>
            </span>
          </Notice>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t.dashboard.available} value={num(open.length, locale)} tone="brand" href="/tasks" />
        <StatCard label={t.dashboard.completed} value={num(submitted.length, locale)} href="/tasks?tab=done" />
        <StatCard label={t.dashboard.accepted} value={num(accepted.length, locale)} />
        <StatCard label={t.dashboard.rejected} value={num(rejected.length, locale)} tone={rejected.length ? "rose" : "default"} />
        <StatCard label={t.dashboard.pending} value={money(wallet?.pending_balance, locale)} tone="amber" href="/wallet" />
        <StatCard label={t.dashboard.withdrawable} value={money(available, locale)} tone="brand" href="/wallet" />
        <StatCard label={t.dashboard.earned} value={money(wallet?.total_earned, locale)} href="/wallet/transactions" />
        <StatCard label={t.wallet.withdrawn} value={money(wallet?.total_withdrawn, locale)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title={t.dashboard.recentTasks} actions={<Link href="/tasks" className="text-sm font-semibold text-brand-700">{t.dashboard.viewAll}</Link>}>
          {list.length === 0 ? <Empty>{t.tasks.empty}</Empty> : (
            <ul className="divide-y divide-slate-100">
              {list.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                  <Link href={`/tasks/${a.id}`} className="min-w-0">
                    <p className="truncate font-semibold hover:text-brand-700">{a.tasks?.title}</p>
                    <p className="text-xs text-slate-500">{dateTime(a.assigned_at, locale)}</p>
                  </Link>
                  {a.task_submissions
                    ? <StatusBadge status={a.task_submissions.reward_status} labels={t.status.reward} />
                    : <StatusBadge status={isOpenAssignment(a) ? a.status : "expired"} labels={t.status.assignment} />}
                </li>
              ))}
            </ul>
          )}
        </Section>
        <div className="space-y-6">
          <Section title={t.dashboard.recentTx} actions={<Link href="/wallet/transactions" className="text-sm font-semibold text-brand-700">{t.dashboard.viewAll}</Link>}>
            {(txs ?? []).length === 0 ? <Empty>{t.wallet.noTx}</Empty> : (
              <ul className="divide-y divide-slate-100">
                {txs!.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span>{(t.wallet.tx as Record<string, string>)[tx.type]}<span className="block text-xs text-slate-500">{dateTime(tx.created_at, locale)}</span></span>
                    <span className="ltr font-bold">{money(tx.amount, locale)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title={t.dashboard.withdrawals}>
            {(withdrawals ?? []).length === 0 ? <Empty>{t.wallet.noRequests}</Empty> : (
              <ul className="divide-y divide-slate-100">
                {withdrawals!.map((w) => (
                  <li key={w.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="ltr font-bold">{money(w.amount, locale)}</span>
                    <StatusBadge status={w.status} labels={t.status.withdrawal} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
