import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateTime } from "@/lib/format";
import { Empty, PageHeader, Pagination, Section } from "@/components/ui";
import { markAllReadAction } from "@/app/actions/member";
import { notificationPath, notificationText, type NotificationEvent } from "@/lib/notify/templates";

export const metadata = { title: "الإشعارات · Notifications" };
const PAGE = 30;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { data } = await supabase.from("notification_logs")
    .select("id, event_type, payload, read_at, created_at")
    .eq("user_id", profile.id).eq("channel", "in_app")
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE)
    .returns<{ id: string; event_type: NotificationEvent; payload: Record<string, unknown>; read_at: string | null; created_at: string }[]>();
  const rows = (data ?? []).slice(0, PAGE);
  const hasUnread = rows.some((r) => !r.read_at);

  return (
    <>
      <PageHeader title={t.notifications.title} actions={hasUnread && (
        <form action={markAllReadAction}><button className="btn-secondary btn-sm">{t.notifications.markAll}</button></form>
      )} />
      <Section>
        {rows.length === 0 ? <Empty>{t.notifications.empty}</Empty> : (
          <ul className="divide-y divide-slate-100">
            {rows.map((n) => (
              <li key={n.id}>
                <Link href={notificationPath(n.event_type, n.payload)} className="flex items-start gap-3 py-3 hover:bg-slate-50">
                  <span className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand-600"}`} aria-label={n.read_at ? undefined : t.notifications.unread} />
                  <span>
                    <span className={n.read_at ? "text-slate-600" : "font-semibold"}>{notificationText(n.event_type, n.payload, locale)}</span>
                    <span className="block text-xs text-slate-500">{dateTime(n.created_at, locale)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={page} hasNext={(data ?? []).length > PAGE} makeHref={(p) => `/notifications?page=${p}`} labels={t.common} />
      </Section>
    </>
  );
}
