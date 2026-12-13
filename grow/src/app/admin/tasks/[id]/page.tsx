import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateTime, money, num } from "@/lib/format";
import { Empty, Notice, PageHeader, Section, StatCard, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { TaskForm } from "@/components/TaskForm";
import { Icon } from "@/components/icons";
import { deleteDraftTaskAction, distributionAction, updateTaskAction } from "@/app/actions/admin";
import type { TaskRow } from "@/lib/types";

type Batch = { id: string; batch_no: number; planned_size: number; assigned_count: number; status: string; error: string | null; started_at: string; completed_at: string | null };

export default async function AdminTaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  const { supabase } = await requireAdmin("manager");
  const { t, locale } = await getI18n();
  const T = t.admin.tasks;
  const [{ data: task }, { data: batches }, { data: settings }] = await Promise.all([
    supabase.from("tasks").select("*").eq("id", id).maybeSingle<TaskRow>(),
    supabase.from("distribution_batches").select("*").eq("task_id", id).order("batch_no", { ascending: false }).limit(50).returns<Batch[]>(),
    supabase.from("platform_settings").select("batch_size, batch_interval_minutes, default_reward").single<{ batch_size: number; batch_interval_minutes: number; default_reward: number }>(),
  ]);
  if (!task) notFound();
  const pct = Math.min(100, Math.round((task.assigned_count / task.target_members) * 100));
  const ds = task.distribution_status;
  const Btn = ({ action, label, cls = "btn-secondary", confirm }: { action: string; label: string; cls?: string; confirm?: string }) => (
    <SubmitButton name="action" value={action} className={`${cls} btn-sm`} confirm={confirm}>{label}</SubmitButton>
  );

  return (
    <>
      <Link href="/admin/tasks" className="text-sm font-semibold text-brand-700">← {T.title}</Link>
      <div className="mt-3">
        <PageHeader title={task.title}
          subtitle={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={task.status} labels={t.status.task} /> <StatusBadge status={ds} labels={t.status.distribution} />{task.campaign_name && <span>· {task.campaign_name}</span>}</span>}
          actions={<>
            <a href={task.content_url} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">{t.admin.reviews.openContent} <Icon name="external" className="size-4" /></a>
            <Link href={`/admin/reviews?task=${task.id}`} className="btn-secondary btn-sm">{t.nav.reviews}</Link>
          </>} />
      </div>
      {created && <div className="mb-4"><Notice tone="success">{T.created}</Notice></div>}

      <Section title={T.distribution} className="mb-6">
        <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{T.progress}</span><span className="ltr">{num(task.assigned_count, locale)} / {num(task.target_members, locale)} ({pct}%)</span></div>
            <div className="h-3 rounded-full bg-slate-100"><div className="h-3 rounded-full bg-gradient-to-r from-brand-500 to-sprout transition-all" style={{ width: `${pct}%` }} /></div>
            <p className="mt-2 text-xs text-slate-500">
              {T.batchSize}: <b className="ltr">{task.batch_size ?? settings?.batch_size}</b> · {T.interval}: <b className="ltr">{task.batch_interval_minutes ?? settings?.batch_interval_minutes}</b>
              {ds === "running" && task.next_batch_at && <> · {T.nextBatch}: <b>{dateTime(task.next_batch_at, locale)}</b></>}
              {task.budget && <> · {T.budget}: <b className="ltr">{money(task.budget, locale)}</b></>}
            </p>
            {task.distribution_error && <div className="mt-3"><Notice tone={ds === "failed" ? "error" : "warn"}>{T.lastError}: <span className="ltr">{task.distribution_error}</span></Notice></div>}
          </div>
          <ActionForm action={distributionAction} className="flex flex-wrap content-start gap-2">
            <input type="hidden" name="task_id" value={task.id} />
            {["idle", "completed", "failed"].includes(ds) && ["draft", "active", "paused"].includes(task.status) && <Btn action="start" label={T.start} cls="btn-primary" />}
            {ds === "running" && <Btn action="pause" label={T.pause} />}
            {["paused", "failed"].includes(ds) && <Btn action="resume" label={T.resume} cls="btn-primary" />}
            {task.status === "active" && <Btn action="pause_task" label={T.pauseTask} />}
            {!["cancelled", "archived"].includes(task.status) && task.status !== "draft" && <Btn action="cancel" label={T.cancel} cls="btn-danger" confirm={T.confirmCancel} />}
            {ds !== "running" && task.status !== "archived" && task.status !== "draft" && <Btn action="archive" label={T.archive} cls="btn-ghost" />}
          </ActionForm>
        </div>
      </Section>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label={T.assigned} value={num(task.assigned_count, locale)} />
        <StatCard label={T.submitted} value={num(task.submitted_count, locale)} />
        <StatCard label={T.accepted} value={`${num(task.accepted_count, locale)} / ${num(task.required_submissions, locale)}`} tone="brand" />
        <StatCard label={T.rejected} value={num(task.rejected_count, locale)} tone="rose" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Section title={T.edit}>
          <TaskForm t={t} task={task} action={updateTaskAction} defaults={{ reward: Number(settings?.default_reward ?? 1) }} rewardLocked={task.assigned_count > 0} />
          {task.status === "draft" && task.assigned_count === 0 && (
            <form action={deleteDraftTaskAction} className="mt-4 border-t border-slate-100 pt-4">
              <input type="hidden" name="task_id" value={task.id} />
              <button className="btn-ghost btn-sm text-rose-600">{T.delete}</button>
            </form>
          )}
        </Section>
        <Section title={T.batches}>
          {(batches ?? []).length === 0 ? <Empty>{t.common.none}</Empty> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>{T.batchNo}</th><th>{T.assigned}</th><th>{t.common.status}</th><th>{t.common.date}</th></tr></thead>
              <tbody>{batches!.map((b) => (
                <tr key={b.id}>
                  <td className="ltr font-bold">#{b.batch_no}</td>
                  <td className="ltr">{b.assigned_count} / {b.planned_size}</td>
                  <td><StatusBadge status={b.status} labels={t.status.batch} />{b.error && <span className="ltr block max-w-48 truncate text-xs text-rose-600" title={b.error}>{b.error}</span>}</td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{dateTime(b.started_at, locale)}</td>
                </tr>))}
              </tbody></table></div>
          )}
        </Section>
      </div>
    </>
  );
}
