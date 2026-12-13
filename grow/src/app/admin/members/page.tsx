import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateOnly, money, num } from "@/lib/format";
import { tiktokProfileUrl } from "@/lib/tiktok";
import { Empty, PageHeader, Pagination, Section, StatusBadge } from "@/components/ui";

export const metadata = { title: "الأعضاء · Members" };
const PAGE = 25;

type Row = {
  id: string; member_no: string; full_name: string; email: string; phone: string; tiktok_username: string;
  status: string; created_at: string; tasks_count: number; accepted_count: number; total_earned: number;
};

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const { supabase } = await requireAdmin("reviewer");
  const { t, locale } = await getI18n();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").replace(/[,()*%\\]/g, " ").trim();

  let query = supabase.from("admin_member_overview").select("*").order("created_at", { ascending: false });
  if (q) {
    const like = `%${q.replace(/^@/, "")}%`;
    query = query.or(`full_name.ilike.${like},member_no.ilike.${like},email.ilike.${like},tiktok_username.ilike.${like}`);
  }
  if (sp.status && ["active", "pending_review", "suspended"].includes(sp.status)) query = query.eq("status", sp.status);
  const { data } = await query.range((page - 1) * PAGE, page * PAGE).returns<Row[]>();
  const rows = (data ?? []).slice(0, PAGE);
  const M = t.admin.members;
  const qs = (p: number) => `/admin/members?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader title={M.title} actions={<Link href="/admin/members/tiktok-requests" className="btn-secondary">{t.nav.tiktokRequests}</Link>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder={M.searchPlaceholder} className="input max-w-md grow" />
        <select name="status" defaultValue={sp.status ?? ""} className="input w-auto">
          <option value="">{t.common.all}</option>
          {Object.entries(t.status.account).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-primary">{t.common.search}</button>
      </form>
      <Section>
        {rows.length === 0 ? <Empty>{t.common.none}</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr>
                <th>{t.dashboard.memberNo}</th><th>{t.auth.fullName}</th><th>{t.auth.email}</th><th>{t.auth.phone}</th>
                <th>{t.auth.tiktok}</th><th>{M.tasks}</th><th>{M.rewards}</th><th>{t.common.status}</th><th>{M.registered}</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td><Link href={`/admin/members/${r.id}`} className="ltr font-bold text-brand-700">{r.member_no}</Link></td>
                    <td className="whitespace-nowrap font-semibold"><Link href={`/admin/members/${r.id}`}>{r.full_name}</Link></td>
                    <td className="ltr text-slate-600">{r.email}</td>
                    <td className="ltr whitespace-nowrap text-slate-600">{r.phone}</td>
                    <td><a href={tiktokProfileUrl(r.tiktok_username)} target="_blank" rel="noopener noreferrer" className="ltr text-brand-700 underline-offset-2 hover:underline">@{r.tiktok_username}</a></td>
                    <td>{num(r.tasks_count, locale)} <span className="text-xs text-slate-400">({num(r.accepted_count, locale)}✓)</span></td>
                    <td className="ltr whitespace-nowrap">{money(r.total_earned, locale)}</td>
                    <td><StatusBadge status={r.status} labels={t.status.account} /></td>
                    <td className="whitespace-nowrap text-slate-500">{dateOnly(r.created_at, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} hasNext={(data ?? []).length > PAGE} makeHref={qs} labels={t.common} />
      </Section>
    </>
  );
}
