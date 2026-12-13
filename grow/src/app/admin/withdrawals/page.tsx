import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateTime, money } from "@/lib/format";
import { maskIban } from "@/lib/iban";
import { Empty, Notice, PageHeader, Pagination, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { revealIbanAction, updateWithdrawalAction } from "@/app/actions/admin";
import { WITHDRAWAL_COLUMNS, type WithdrawalRow } from "@/lib/types";

export const metadata = { title: "السحوبات · Withdrawals" };
const PAGE = 20;
type Row = WithdrawalRow & { profiles: { full_name: string; member_no: string } | null };

export default async function AdminWithdrawalsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { supabase } = await requireAdmin("manager");
  const { t, locale } = await getI18n();
  const sp = await searchParams;
  const status = sp.status ?? "open";
  const page = Math.max(1, Number(sp.page) || 1);
  const W = t.admin.withdrawals;

  let q = supabase.from("withdrawal_requests").select(`${WITHDRAWAL_COLUMNS}, profiles!withdrawal_requests_user_id_fkey(full_name, member_no)`).order("created_at");
  q = status === "open" ? q.in("status", ["new", "under_review", "approved"]) : status === "all" ? q : q.eq("status", status);
  const { data } = await q.range((page - 1) * PAGE, page * PAGE).returns<Row[]>();
  const rows = (data ?? []).slice(0, PAGE);
  const filters = ["open", "new", "under_review", "approved", "paid", "rejected", "all"];

  return (
    <>
      <PageHeader title={W.title} />
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link key={f} href={`/admin/withdrawals?status=${f}`} className={`btn btn-sm ${status === f ? "bg-brand-600 text-white" : "border border-slate-200 bg-white"}`}>
            {f === "open" ? t.admin.stats.withdrawals_open : f === "all" ? t.common.all : (t.status.withdrawal as Record<string, string>)[f]}
          </Link>
        ))}
      </div>
      <div className="mb-4"><Notice tone="warn">{W.paidWarning}</Notice></div>
      {rows.length === 0 ? <div className="card"><Empty>{W.empty}</Empty></div> : (
        <div className="space-y-4">
          {rows.map((w) => (
            <article key={w.id} className="card grid gap-4 p-5 lg:grid-cols-[1fr_1.2fr]">
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center gap-3">
                  <span className="ltr text-2xl font-black text-brand-900">{money(w.amount, locale)}</span>
                  <StatusBadge status={w.status} labels={t.status.withdrawal} />
                </div>
                <p><Link href={`/admin/members/${w.user_id}`} className="font-bold text-brand-800 hover:underline">{w.profiles?.full_name}</Link> <span className="ltr text-xs text-slate-500">{w.profiles?.member_no}</span></p>
                <p>{t.withdraw.bankName}: <b>{w.bank_name}</b></p>
                <p>{t.withdraw.holder}: <b>{w.account_holder}</b></p>
                <p>{t.withdraw.iban}: <b className="ltr">{maskIban(w.iban_last4)}</b></p>
                <p className="text-xs text-slate-500">{dateTime(w.created_at, locale)}</p>
                {w.rejection_reason && <p className="text-rose-700">{t.common.reason}: {w.rejection_reason}</p>}
                {w.payment_reference && <p className="text-brand-700">{t.withdraw.reference}: <span className="ltr">{w.payment_reference}</span> · {dateTime(w.paid_at, locale)}</p>}
                <ActionForm action={revealIbanAction} className="pt-1">
                  <input type="hidden" name="withdrawal_id" value={w.id} />
                  <SubmitButton className="btn-ghost btn-sm">{W.reveal}</SubmitButton>
                </ActionForm>
              </div>
              {["new", "under_review", "approved"].includes(w.status) && (
                <ActionForm action={updateWithdrawalAction} className="space-y-2 rounded-xl bg-slate-50 p-4">
                  <input type="hidden" name="withdrawal_id" value={w.id} />
                  <input name="note" className="input" placeholder={t.common.note} />
                  {w.status === "approved" ? (
                    <>
                      <input name="reference" className="input ltr" placeholder={W.referenceRequired} />
                      <div className="flex flex-wrap gap-2">
                        <SubmitButton name="status" value="paid" className="btn-primary btn-sm" confirm={W.paidWarning}>{W.markPaid}</SubmitButton>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {w.status === "new" && <SubmitButton name="status" value="under_review" className="btn-secondary btn-sm">{W.markReview}</SubmitButton>}
                      <SubmitButton name="status" value="approved" className="btn-primary btn-sm">{W.approve}</SubmitButton>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-2">
                    <input name="reason" className="input max-w-xs grow py-1.5" placeholder={t.common.reason} />
                    <SubmitButton name="status" value="rejected" className="btn-danger btn-sm">{W.reject}</SubmitButton>
                  </div>
                </ActionForm>
              )}
            </article>
          ))}
        </div>
      )}
      <Pagination page={page} hasNext={(data ?? []).length > PAGE} makeHref={(p) => `/admin/withdrawals?status=${status}&page=${p}`} labels={t.common} />
    </>
  );
}
