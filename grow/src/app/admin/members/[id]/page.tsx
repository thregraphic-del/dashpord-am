import Link from "next/link";
import { notFound } from "next/navigation";
import { isManager, requireAdmin, type Profile } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateOnly, dateTime, money } from "@/lib/format";
import { tiktokProfileUrl } from "@/lib/tiktok";
import { Badge, Empty, Notice, PageHeader, Section, StatCard, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { TxTable } from "@/components/TxTable";
import { addMemberNoteAction, setMemberStatusAction, setTiktokAction, walletAdjustmentAction } from "@/app/actions/admin";
import { ASSIGNMENT_SELECT, type AssignmentRow, type TxRow, type WalletRow } from "@/lib/types";

export default async function MemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, adminRole } = await requireAdmin("reviewer");
  const { t, locale } = await getI18n();
  const M = t.admin.members;

  const [{ data: p }, { data: wallet }, { data: assignments }, { data: txs }, { data: notes }, { data: activity }, { data: pendingReq }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle<Profile>(),
    supabase.from("wallets").select("*").eq("user_id", id).maybeSingle<WalletRow>(),
    supabase.from("task_assignments").select(ASSIGNMENT_SELECT).eq("user_id", id).order("assigned_at", { ascending: false }).limit(20).returns<AssignmentRow[]>(),
    supabase.from("wallet_transactions").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(15).returns<TxRow[]>(),
    supabase.from("admin_member_notes").select("id, note, created_at, profiles!admin_member_notes_author_id_fkey(full_name)").eq("member_id", id)
      .order("created_at", { ascending: false }).returns<{ id: string; note: string; created_at: string; profiles: { full_name: string } | null }[]>(),
    supabase.from("audit_logs").select("id, action, actor_role, old_data, new_data, reason, created_at").eq("entity_type", "profile").eq("entity_id", id)
      .order("created_at", { ascending: false }).limit(20)
      .returns<{ id: number; action: string; actor_role: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; reason: string | null; created_at: string }[]>(),
    supabase.from("tiktok_change_requests").select("new_username").eq("user_id", id).eq("status", "pending").maybeSingle<{ new_username: string }>(),
  ]);
  if (!p) notFound();
  const manager = isManager(adminRole);

  return (
    <>
      <Link href="/admin/members" className="text-sm font-semibold text-brand-700">← {t.nav.members}</Link>
      <div className="mt-3">
        <PageHeader title={p.full_name}
          subtitle={<span className="flex flex-wrap items-center gap-2"><span className="ltr">{p.member_no}</span><StatusBadge status={p.status} labels={t.status.account} /></span>} />
      </div>
      {p.status_reason && <div className="mb-4"><Notice tone={p.status === "suspended" ? "error" : "info"}>{t.common.reason}: {p.status_reason}</Notice></div>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Section title={M.profile}>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">{t.auth.email}</dt><dd className="ltr font-semibold">{p.email} <Badge tone={p.email_verified ? "green" : "amber"}>{p.email_verified ? "✓" : "✗"}</Badge></dd></div>
              <div><dt className="text-slate-500">{t.auth.phone}</dt><dd className="ltr font-semibold">{p.phone} <Badge tone={p.phone_verified ? "green" : "gray"}>{p.phone_verified ? "✓" : "✗"}</Badge></dd></div>
              <div>
                <dt className="text-slate-500">{t.auth.tiktok}</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <span className="ltr font-bold">@{p.tiktok_username}</span>
                  <a href={tiktokProfileUrl(p.tiktok_username)} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">{M.reviewTiktok} <Icon name="external" className="size-3.5" /></a>
                </dd>
                {pendingReq && <dd className="mt-1 text-xs text-amber-700">{t.profile.pendingTiktok}: <Link href="/admin/members/tiktok-requests" className="ltr underline">@{pendingReq.new_username}</Link></dd>}
              </div>
              <div><dt className="text-slate-500">{M.registered}</dt><dd className="font-semibold">{dateOnly(p.created_at, locale)}</dd></div>
            </dl>
          </Section>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label={t.wallet.available} value={money(wallet?.available_balance, locale)} tone="brand" />
            <StatCard label={t.wallet.pending} value={money(wallet?.pending_balance, locale)} tone="amber" />
            <StatCard label={t.wallet.earned} value={money(wallet?.total_earned, locale)} />
            <StatCard label={t.wallet.withdrawn} value={money(wallet?.total_withdrawn, locale)} />
          </div>

          <Section title={M.taskHistory}>
            {(assignments ?? []).length === 0 ? <Empty>{t.common.none}</Empty> : (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>{t.admin.reviews.task}</th><th>{t.common.date}</th><th>{t.common.status}</th><th>{t.tasks.reward}</th></tr></thead>
                <tbody>{assignments!.map((a) => (
                  <tr key={a.id}>
                    <td><Link className="font-semibold text-brand-800" href={`/admin/tasks/${a.task_id}`}>{a.tasks?.title}</Link></td>
                    <td className="whitespace-nowrap text-slate-500">{dateTime(a.assigned_at, locale)}</td>
                    <td><StatusBadge status={a.status} labels={t.status.assignment} /></td>
                    <td>{a.task_submissions ? <StatusBadge status={a.task_submissions.reward_status} labels={t.status.reward} /> : "—"}</td>
                  </tr>))}
                </tbody></table></div>
            )}
          </Section>

          <Section title={M.rewardHistory}>
            {(txs ?? []).length ? <TxTable rows={txs!} t={t} locale={locale} /> : <Empty>{t.wallet.noTx}</Empty>}
          </Section>

          <Section title={M.activity}>
            {(activity ?? []).length === 0 ? <Empty>{t.common.none}</Empty> : (
              <ul className="divide-y divide-slate-100 text-sm">
                {activity!.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                    <span>
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{a.action}</code>
                      {a.old_data && a.new_data && (
                        <span className="ltr ms-2 text-xs text-slate-600">{JSON.stringify(a.old_data)} → {JSON.stringify(a.new_data)}</span>
                      )}
                      {a.reason && <span className="block text-xs text-slate-500">{a.reason}</span>}
                    </span>
                    <span className="text-xs text-slate-500">{(t.admin.roles as Record<string, string>)[a.actor_role] ?? a.actor_role} · {dateTime(a.created_at, locale)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          {manager && (
            <Section title={M.setStatus}>
              <ActionForm action={setMemberStatusAction}>
                <input type="hidden" name="member_id" value={p.id} />
                <textarea name="reason" className="input min-h-16" placeholder={`${t.common.reason}…`} />
                <div className="flex flex-wrap gap-2">
                  {p.status !== "active" && <SubmitButton name="status" value="active" className="btn-primary btn-sm">{M.activate}</SubmitButton>}
                  {p.status !== "pending_review" && <SubmitButton name="status" value="pending_review" className="btn-secondary btn-sm">{M.markReview}</SubmitButton>}
                  {p.status !== "suspended" && <SubmitButton name="status" value="suspended" className="btn-danger btn-sm">{M.suspend}</SubmitButton>}
                </div>
              </ActionForm>
            </Section>
          )}

          <Section title={M.notes}>
            <ActionForm action={addMemberNoteAction} resetOnSuccess>
              <input type="hidden" name="member_id" value={p.id} />
              <textarea name="note" className="input min-h-20" required maxLength={4000} />
              <SubmitButton className="btn-secondary btn-sm">{M.addNote}</SubmitButton>
            </ActionForm>
            <ul className="mt-4 space-y-3">
              {(notes ?? []).map((n) => (
                <li key={n.id} className="rounded-xl bg-amber-50 p-3 text-sm">
                  <p className="whitespace-pre-line">{n.note}</p>
                  <p className="mt-1 text-xs text-slate-500">{n.profiles?.full_name} · {dateTime(n.created_at, locale)}</p>
                </li>
              ))}
            </ul>
          </Section>

          {manager && (
            <Section title={M.setTiktok}>
              <ActionForm action={setTiktokAction}>
                <input type="hidden" name="member_id" value={p.id} />
                <input name="tiktok_username" className="input ltr" placeholder="@username" required />
                <input name="reason" className="input" placeholder={t.common.reason} required minLength={3} />
                <SubmitButton className="btn-secondary btn-sm">{t.common.save}</SubmitButton>
              </ActionForm>
            </Section>
          )}

          {adminRole === "super_admin" && (
            <Section title={M.adjust}>
              <ActionForm action={walletAdjustmentAction} resetOnSuccess>
                <input type="hidden" name="member_id" value={p.id} />
                <input name="amount" type="number" step="0.01" min="0.01" className="input ltr" placeholder={t.common.amount} required />
                <input name="reason" className="input" placeholder={t.common.reason} required minLength={5} />
                <div className="flex gap-2">
                  <SubmitButton name="direction" value="credit" className="btn-primary btn-sm" confirm={`${M.credit}?`}>{M.credit}</SubmitButton>
                  <SubmitButton name="direction" value="debit" className="btn-danger btn-sm" confirm={`${M.debit}?`}>{M.debit}</SubmitButton>
                </div>
              </ActionForm>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
