import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateTime, money, num } from "@/lib/format";
import { Empty, Notice, PageHeader, Section, StatCard, StatusBadge } from "@/components/ui";

export const metadata = { title: "لوحة الإدارة · Admin" };

type Stats = Record<string, number>;

export default async function AdminHome() {
  const { supabase } = await requireAdmin("reviewer");
  const { t, locale } = await getI18n();
  const [{ data: stats }, { data: audit }, { data: failed }] = await Promise.all([
    supabase.rpc("admin_dashboard_stats").returns<Stats>(),
    supabase.from("audit_logs").select("id, action, entity_type, entity_id, actor_role, reason, created_at")
      .neq("actor_role", "member").neq("actor_role", "system").order("created_at", { ascending: false }).limit(10)
      .returns<{ id: number; action: string; entity_type: string; entity_id: string | null; actor_role: string; reason: string | null; created_at: string }[]>(),
    supabase.from("notification_logs").select("id, channel, event_type, last_error, attempts, created_at, status")
      .eq("status", "failed").order("created_at", { ascending: false }).limit(8)
      .returns<{ id: string; channel: string; event_type: string; last_error: string | null; attempts: number; created_at: string; status: string }[]>(),
  ]);
  const s = (stats ?? {}) as Stats;
  const L = t.admin.stats;
  const n = (k: string) => num(s[k], locale);

  return (
    <>
      <PageHeader title={t.admin.title} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <StatCard label={L.members_total} value={n("members_total")} href="/admin/members" />
        <StatCard label={L.members_active} value={n("members_active")} tone="brand" />
        <StatCard label={L.members_new_7d} value={n("members_new_7d")} />
        <StatCard label={L.tasks_total} value={n("tasks_total")} href="/admin/tasks" />
        <StatCard label={L.tasks_active} value={n("tasks_active")} tone="brand" />
        <StatCard label={L.tasks_completed} value={n("tasks_completed")} />
        <StatCard label={L.submissions_total} value={n("submissions_total")} />
        <StatCard label={L.submissions_accepted} value={n("submissions_accepted")} tone="brand" />
        <StatCard label={L.submissions_rejected} value={n("submissions_rejected")} tone="rose" />
        <StatCard label={L.rewards_total} value={money(s.rewards_total, locale)} tone="brand" />
        <StatCard label={L.pending_balance_total} value={money(s.pending_balance_total, locale)} tone="amber" />
        <StatCard label={L.withdrawals_total} value={n("withdrawals_total")} href="/admin/withdrawals" />
      </div>

      <h2 className="mb-3 mt-8 font-bold text-brand-950">{t.admin.attention}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label={L.submissions_pending} value={n("submissions_pending")} tone={s.submissions_pending ? "amber" : "default"} href="/admin/reviews" />
        <StatCard label={L.withdrawals_open} value={n("withdrawals_open")} tone={s.withdrawals_open ? "amber" : "default"} href="/admin/withdrawals" />
        <StatCard label={L.tiktok_requests_pending} value={n("tiktok_requests_pending")} tone={s.tiktok_requests_pending ? "amber" : "default"} href="/admin/members/tiktok-requests" />
        <StatCard label={L.notifications_failed} value={n("notifications_failed")} tone={s.notifications_failed ? "rose" : "default"} />
        <StatCard label={L.batches_failed_7d} value={n("batches_failed_7d")} tone={s.batches_failed_7d ? "rose" : "default"} href="/admin/tasks" />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Section title={t.admin.recentAudit}>
          {(audit ?? []).length === 0 ? <Empty>{t.common.none}</Empty> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {audit!.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{a.action}</code>{" "}
                    {a.entity_type === "profile" && a.entity_id
                      ? <Link className="text-brand-700" href={`/admin/members/${a.entity_id}`}>{a.entity_type}</Link>
                      : a.entity_type === "task" && a.entity_id
                        ? <Link className="text-brand-700" href={`/admin/tasks/${a.entity_id}`}>{a.entity_type}</Link>
                        : <span className="text-slate-500">{a.entity_type}</span>}
                    {a.reason && <span className="block text-xs text-slate-500">{a.reason}</span>}
                  </span>
                  <span className="text-xs text-slate-500">{(t.admin.roles as Record<string, string>)[a.actor_role] ?? a.actor_role} · {dateTime(a.created_at, locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title={t.admin.failedNotifications}>
          {(failed ?? []).length === 0 ? <Empty>{t.common.none}</Empty> : (
            <>
              <ul className="divide-y divide-slate-100 text-sm">
                {failed!.map((f) => (
                  <li key={f.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{f.channel} · {f.event_type}</span>
                      <StatusBadge status={f.status} labels={t.status.notification} />
                    </div>
                    <p className="ltr truncate text-xs text-rose-700">{f.last_error}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-3"><Notice tone="info">{t.admin.settings.integrationsNote}</Notice></div>
            </>
          )}
        </Section>
      </div>
    </>
  );
}
