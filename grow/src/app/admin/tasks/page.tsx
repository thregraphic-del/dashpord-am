import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateOnly, money, num } from "@/lib/format";
import { Empty, PageHeader, Section, StatusBadge } from "@/components/ui";
import type { TaskRow } from "@/lib/types";

export const metadata = { title: "إدارة المهام · Tasks" };

export default async function AdminTasksPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase } = await requireAdmin("manager");
  const { t, locale } = await getI18n();
  const { status } = await searchParams;
  let q = supabase.from("tasks").select("*").order("created_at", { ascending: false }).limit(200);
  q = status ? q.eq("status", status) : q.neq("status", "archived");
  const { data } = await q.returns<TaskRow[]>();
  const T = t.admin.tasks;
  return (
    <>
      <PageHeader title={T.title} actions={<Link href="/admin/tasks/new" className="btn-primary">+ {T.new}</Link>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {["", "draft", "active", "paused", "completed", "cancelled", "archived"].map((s) => (
          <Link key={s} href={s ? `/admin/tasks?status=${s}` : "/admin/tasks"}
            className={`btn btn-sm ${status === s || (!status && !s) ? "bg-brand-600 text-white" : "border border-slate-200 bg-white"}`}>
            {s ? (t.status.task as Record<string, string>)[s] : t.common.all}
          </Link>
        ))}
      </div>
      <Section>
        {(data ?? []).length === 0 ? <Empty>{t.common.none}</Empty> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{T.name}</th><th>{T.campaign}</th><th>{t.common.status}</th><th>{T.distribution}</th><th>{T.progress}</th><th>{T.participants}</th><th>{T.reward}</th><th>{T.startsAt}</th></tr></thead>
            <tbody>{data!.map((task) => {
              const pct = Math.min(100, Math.round((task.assigned_count / task.target_members) * 100));
              return (
                <tr key={task.id} className="hover:bg-slate-50">
                  <td className="max-w-xs"><Link href={`/admin/tasks/${task.id}`} className="font-bold text-brand-800 hover:underline">{task.title}</Link></td>
                  <td className="text-slate-500">{task.campaign_name || "—"}</td>
                  <td><StatusBadge status={task.status} labels={t.status.task} /></td>
                  <td><StatusBadge status={task.distribution_status} labels={t.status.distribution} /></td>
                  <td className="min-w-36">
                    <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${pct}%` }} /></div>
                    <span className="ltr text-xs text-slate-500">{num(task.assigned_count, locale)} / {num(task.target_members, locale)}</span>
                  </td>
                  <td className="ltr whitespace-nowrap text-xs">{num(task.submitted_count, locale)} · <span className="text-brand-700">{num(task.accepted_count, locale)}✓</span> · <span className="text-rose-600">{num(task.rejected_count, locale)}✗</span></td>
                  <td className="ltr whitespace-nowrap">{money(task.reward_amount, locale)}</td>
                  <td className="whitespace-nowrap text-slate-500">{dateOnly(task.starts_at, locale)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </Section>
    </>
  );
}
