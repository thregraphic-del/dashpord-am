import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { money, dateTime } from "@/lib/format";
import { Notice, Section, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ASSIGNMENT_SELECT, isOpenAssignment, type AssignmentRow, type SubmissionRow } from "@/lib/types";

export default async function TaskDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ submitted?: string }>;
}) {
  const { id } = await params;
  const { submitted } = await searchParams;
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();

  const { data: a } = await supabase.from("task_assignments").select(ASSIGNMENT_SELECT)
    .eq("id", id).eq("user_id", profile.id).maybeSingle<AssignmentRow>();
  if (!a || !a.tasks) notFound();
  const task = a.tasks;
  const open = isOpenAssignment(a) && profile.status === "active";
  if (open && !a.opened_at) await supabase.rpc("open_assignment", { p_assignment_id: a.id, p_content_opened: false });

  const { data: sub } = a.task_submissions
    ? await supabase.from("task_submissions").select("*").eq("assignment_id", a.id).maybeSingle<SubmissionRow>()
    : { data: null };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/tasks" className="text-sm font-semibold text-brand-700">← {t.nav.tasks}</Link>
      {submitted && <Notice tone="success">{t.submit.success}</Notice>}

      <div className="card overflow-hidden">
        {task.thumbnail_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={task.thumbnail_url} alt="" className="aspect-video w-full object-cover" />
        )}
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-brand-950">{task.title}</h1>
              {task.campaign_name && <p className="mt-1 text-sm text-slate-500">{t.tasks.campaign}: {task.campaign_name}</p>}
            </div>
            <span className="rounded-xl bg-brand-50 px-3 py-2 text-center">
              <span className="block text-xs text-brand-800">{t.tasks.reward}</span>
              <span className="ltr text-lg font-black text-brand-700">{money(task.reward_amount, locale)}</span>
            </span>
          </div>
          {task.description && (
            <div><h2 className="text-sm font-bold text-slate-500">{t.tasks.description}</h2><p className="mt-1 whitespace-pre-line leading-7">{task.description}</p></div>
          )}
          <p className="text-sm text-slate-500">{task.ends_at ? `${t.tasks.endsAt}: ${dateTime(task.ends_at, locale)}` : t.tasks.noEnd}</p>

          {open && (
            <>
              <Notice tone="info">{t.tasks.honesty}</Notice>
              <ol className="space-y-3">
                <li className="flex flex-wrap items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">1</span>
                  <a href={`/tasks/${a.id}/watch`} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                    <Icon name="play" className="size-4" /> {t.tasks.watch} <Icon name="external" className="size-4" />
                  </a>
                  {a.content_opened_at && <span className="text-xs text-brand-700">✓ {t.tasks.contentOpened}</span>}
                </li>
                <p className="hint ms-10">{t.tasks.watchHint}</p>
                <li className="flex items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">2</span>
                  <Link href={`/tasks/${a.id}/submit`} className="btn-primary">{t.tasks.rateNow}</Link>
                </li>
              </ol>
            </>
          )}
          {!open && !sub && <Notice tone="warn">{t.tasks.notOpenAnymore}</Notice>}
        </div>
      </div>

      {sub && (
        <Section title={t.tasks.yourSubmission} actions={<StatusBadge status={sub.reward_status} labels={t.status.reward} />}>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">{t.submit.watchedFully}</dt><dd className="font-semibold">{sub.watched_fully ? t.common.yes : t.common.no}</dd></div>
            <div><dt className="text-slate-500">{t.submit.overall}</dt><dd className="font-semibold">{"★".repeat(sub.overall_rating)}{"☆".repeat(5 - sub.overall_rating)}</dd></div>
            <div><dt className="text-slate-500">{t.submit.clarity}</dt><dd className="font-semibold">{sub.clarity_rating}/5</dd></div>
            <div><dt className="text-slate-500">{t.submit.enjoyment}</dt><dd className="font-semibold">{sub.enjoyment_rating}/5</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">{t.submit.likedMost}</dt><dd>{sub.liked_most}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">{t.submit.improvement}</dt><dd>{sub.improvement}</dd></div>
            {sub.notes && <div className="sm:col-span-2"><dt className="text-slate-500">{t.submit.notes}</dt><dd>{sub.notes}</dd></div>}
          </dl>
          {sub.status === "rejected" && sub.review_reason && (
            <div className="mt-4"><Notice tone="error"><b>{t.tasks.rejectedReason}:</b> {sub.review_reason}</Notice></div>
          )}
        </Section>
      )}
    </div>
  );
}
