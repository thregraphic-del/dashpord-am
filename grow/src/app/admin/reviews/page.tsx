import Link from "next/link";
import { requireAdmin, isManager } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateTime, money } from "@/lib/format";
import { tiktokProfileUrl } from "@/lib/tiktok";
import { Empty, Notice, PageHeader, Pagination, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { creditRewardAction, reviewSubmissionAction } from "@/app/actions/admin";
import type { SubmissionRow } from "@/lib/types";

export const metadata = { title: "مراجعة التقييمات · Reviews" };
const PAGE = 20;

type Row = SubmissionRow & {
  tasks: { id: string; title: string; content_url: string } | null;
  profiles: { full_name: string; member_no: string; tiktok_username: string } | null;
  task_assignments: { content_opened_at: string | null; assigned_at: string } | null;
};

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ tab?: string; task?: string; page?: string }> }) {
  const { supabase, adminRole } = await requireAdmin("reviewer");
  const { t, locale } = await getI18n();
  const sp = await searchParams;
  const tab = sp.tab === "reviewed" ? "reviewed" : "pending";
  const page = Math.max(1, Number(sp.page) || 1);
  const R = t.admin.reviews;

  let q = supabase.from("task_submissions")
    .select("*, tasks(id, title, content_url), profiles(full_name, member_no, tiktok_username), task_assignments(content_opened_at, assigned_at)");
  q = tab === "pending" ? q.eq("status", "pending").order("created_at") : q.neq("status", "pending").order("reviewed_at", { ascending: false });
  if (sp.task) q = q.eq("task_id", sp.task);
  const { data } = await q.range((page - 1) * PAGE, page * PAGE).returns<Row[]>();
  const rows = (data ?? []).slice(0, PAGE);
  const href = (p: number, tb = tab) => `/admin/reviews?${new URLSearchParams({ tab: tb, page: String(p), ...(sp.task ? { task: sp.task } : {}) })}`;
  const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

  return (
    <>
      <PageHeader title={R.title} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["pending", "reviewed"] as const).map((k) => (
          <Link key={k} href={href(1, k)} className={`btn btn-sm ${tab === k ? "bg-brand-600 text-white" : "border border-slate-200 bg-white"}`}>
            {k === "pending" ? R.pendingOnly : R.reviewed}
          </Link>
        ))}
        {sp.task && <Link href={`/admin/reviews?tab=${tab}`} className="btn-ghost btn-sm">✕ {R.task}</Link>}
      </div>
      <div className="mb-4"><Notice tone="info">{R.openedHint}</Notice></div>

      {rows.length === 0 ? <div className="card"><Empty>{R.empty}</Empty></div> : (
        <div className="space-y-4">
          {rows.map((s) => (
            <article key={s.id} className="card p-5">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <Link href={`/admin/tasks/${s.task_id}`} className="font-bold text-brand-900 hover:underline">{s.tasks?.title}</Link>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <Link href={`/admin/members/${s.user_id}`} className="font-semibold text-slate-700 hover:underline">{s.profiles?.full_name}</Link>
                    <span className="ltr">{s.profiles?.member_no}</span>
                    {s.profiles && <a className="ltr text-brand-700 underline" href={tiktokProfileUrl(s.profiles.tiktok_username)} target="_blank" rel="noopener noreferrer">@{s.profiles.tiktok_username}</a>}
                    <span>{dateTime(s.created_at, locale)}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {s.tasks && <a href={s.tasks.content_url} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">{R.openContent} <Icon name="external" className="size-3.5" /></a>}
                  <StatusBadge status={s.reward_status} labels={t.status.reward} />
                </div>
              </header>
              <dl className="grid gap-3 py-4 text-sm md:grid-cols-4">
                <div><dt className="text-xs text-slate-500">{t.submit.watchedFully}</dt><dd className={`font-bold ${s.watched_fully ? "text-brand-700" : "text-rose-600"}`}>{s.watched_fully ? t.common.yes : t.common.no}</dd></div>
                <div><dt className="text-xs text-slate-500">{t.submit.clarity}</dt><dd className="text-amber-500">{stars(s.clarity_rating)}</dd></div>
                <div><dt className="text-xs text-slate-500">{t.submit.enjoyment}</dt><dd className="text-amber-500">{stars(s.enjoyment_rating)}</dd></div>
                <div><dt className="text-xs text-slate-500">{t.submit.overall}</dt><dd className="text-amber-500">{stars(s.overall_rating)}</dd></div>
                <div className="md:col-span-2"><dt className="text-xs text-slate-500">{t.submit.likedMost}</dt><dd className="whitespace-pre-line">{s.liked_most}</dd></div>
                <div className="md:col-span-2"><dt className="text-xs text-slate-500">{t.submit.improvement}</dt><dd className="whitespace-pre-line">{s.improvement}</dd></div>
                {s.notes && <div className="md:col-span-4"><dt className="text-xs text-slate-500">{t.submit.notes}</dt><dd className="whitespace-pre-line">{s.notes}</dd></div>}
                <div className="md:col-span-4 text-xs text-slate-500">
                  {s.task_assignments?.content_opened_at ? `${R.contentOpenedAt}: ${dateTime(s.task_assignments.content_opened_at, locale)}` : R.notOpened}
                </div>
              </dl>
              {s.status === "pending" ? (
                <ActionForm action={reviewSubmissionAction} className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <input type="hidden" name="submission_id" value={s.id} />
                  <SubmitButton name="decision" value="accepted" className="btn-primary btn-sm">✓ {R.accept} (+{money(s.reward_amount, locale)})</SubmitButton>
                  <input name="reason" className="input max-w-sm grow py-1.5" placeholder={R.rejectReason} />
                  <SubmitButton name="decision" value="rejected" className="btn-danger btn-sm">{R.reject}</SubmitButton>
                </ActionForm>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
                  <span className="text-slate-600">{s.review_reason && <>{t.common.reason}: {s.review_reason} · </>}{dateTime(s.reviewed_at, locale)}</span>
                  {s.reward_status === "accepted" && isManager(adminRole) && (
                    <ActionForm action={creditRewardAction} className="flex items-center gap-2">
                      <input type="hidden" name="submission_id" value={s.id} />
                      <SubmitButton className="btn-primary btn-sm">{R.creditNow}</SubmitButton>
                    </ActionForm>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      <Pagination page={page} hasNext={(data ?? []).length > PAGE} makeHref={(p) => href(p)} labels={t.common} />
    </>
  );
}
