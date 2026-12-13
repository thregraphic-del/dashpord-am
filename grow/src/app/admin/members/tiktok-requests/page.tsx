import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateTime } from "@/lib/format";
import { tiktokProfileUrl } from "@/lib/tiktok";
import { Empty, PageHeader, Section } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { reviewTiktokChangeAction } from "@/app/actions/admin";

export default async function TiktokRequestsPage() {
  const { supabase } = await requireAdmin("manager");
  const { t, locale } = await getI18n();
  const { data } = await supabase.from("tiktok_change_requests")
    .select("id, user_id, old_username, new_username, created_at, profiles!tiktok_change_requests_user_id_fkey(full_name, member_no)")
    .eq("status", "pending").order("created_at")
    .returns<{ id: string; user_id: string; old_username: string; new_username: string; created_at: string; profiles: { full_name: string; member_no: string } | null }[]>();
  const T = t.admin.tiktok;
  return (
    <>
      <Link href="/admin/members" className="text-sm font-semibold text-brand-700">← {t.nav.members}</Link>
      <div className="mt-3"><PageHeader title={T.title} /></div>
      <Section>
        {(data ?? []).length === 0 ? <Empty>{T.empty}</Empty> : (
          <ul className="divide-y divide-slate-100">
            {data!.map((r) => (
              <li key={r.id} className="grid gap-3 py-4 lg:grid-cols-[1fr_1fr_auto] lg:items-center">
                <div>
                  <Link href={`/admin/members/${r.user_id}`} className="font-bold text-brand-800">{r.profiles?.full_name}</Link>
                  <p className="ltr text-xs text-slate-500">{r.profiles?.member_no} · {dateTime(r.created_at, locale)}</p>
                </div>
                <div className="ltr flex flex-wrap items-center gap-2 text-sm">
                  <a className="text-slate-600 underline" href={tiktokProfileUrl(r.old_username)} target="_blank" rel="noopener noreferrer">@{r.old_username}</a>
                  <span>→</span>
                  <a className="font-bold text-brand-700 underline" href={tiktokProfileUrl(r.new_username)} target="_blank" rel="noopener noreferrer">@{r.new_username}</a>
                </div>
                <ActionForm action={reviewTiktokChangeAction} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="request_id" value={r.id} />
                  <input name="reason" className="input w-44 py-1.5" placeholder={t.common.reason} />
                  <SubmitButton name="approve" value="true" className="btn-primary btn-sm">{T.approve}</SubmitButton>
                  <SubmitButton name="approve" value="false" className="btn-danger btn-sm">{T.reject}</SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
