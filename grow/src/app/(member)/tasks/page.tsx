import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { money, dateTime } from "@/lib/format";
import { Empty, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { ASSIGNMENT_SELECT, isOpenAssignment, type AssignmentRow } from "@/lib/types";

export const metadata = { title: "المهام · Tasks" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();
  const tab = (await searchParams).tab ?? "open";
  const { data } = await supabase.from("task_assignments").select(ASSIGNMENT_SELECT)
    .eq("user_id", profile.id).order("assigned_at", { ascending: false }).limit(200).returns<AssignmentRow[]>();
  const all = data ?? [];
  const groups = {
    open: all.filter((a) => isOpenAssignment(a)),
    done: all.filter((a) => a.task_submissions),
    closed: all.filter((a) => !a.task_submissions && !isOpenAssignment(a)),
  };
  const list = groups[tab as keyof typeof groups] ?? groups.open;
  const tabs = [["open", t.tasks.open], ["done", t.tasks.done], ["closed", t.tasks.closed]] as const;

  return (
    <>
      <PageHeader title={t.tasks.title} />
      {profile.status !== "active" && <div className="mb-4"><Notice tone="warn">{profile.status === "suspended" ? t.dashboard.suspendedNotice : t.dashboard.pendingReviewNotice}</Notice></div>}
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/tasks?tab=${k}`}
            className={`btn-sm btn ${tab === k ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>
            {label} <span className="opacity-70">({groups[k].length})</span>
          </Link>
        ))}
      </div>
      {list.length === 0 ? <div className="card"><Empty>{t.tasks.empty}</Empty></div> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((a) => (
            <Link key={a.id} href={`/tasks/${a.id}`} className="card group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="relative aspect-video bg-gradient-to-br from-brand-800 to-brand-950">
                {a.tasks?.thumbnail_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={a.tasks.thumbnail_url} alt="" className="size-full object-cover" loading="lazy" />
                  : <div className="flex size-full items-center justify-center text-sprout"><svg viewBox="0 0 24 24" className="size-12" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></div>}
                <span className="absolute top-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-black text-brand-800 ltr:left-2 rtl:right-2">
                  +{money(a.tasks?.reward_amount, locale)}
                </span>
              </div>
              <div className="space-y-2 p-4">
                <p className="font-bold leading-6 group-hover:text-brand-700">{a.tasks?.title}</p>
                {a.tasks?.campaign_name && <p className="text-xs text-slate-500">{t.tasks.campaign}: {a.tasks.campaign_name}</p>}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">{a.tasks?.ends_at ? `${t.tasks.endsAt}: ${dateTime(a.tasks.ends_at, locale)}` : t.tasks.noEnd}</span>
                  {a.task_submissions
                    ? <StatusBadge status={a.task_submissions.reward_status} labels={t.status.reward} />
                    : <StatusBadge status={isOpenAssignment(a) ? a.status : "expired"} labels={t.status.assignment} />}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
