import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dateOnly, dateTime } from "@/lib/format";
import { tiktokProfileUrl } from "@/lib/tiktok";
import { env } from "@/lib/env";
import { Badge, Notice, PageHeader, Section, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { sendPhoneOtpAction, verifyPhoneOtpAction } from "@/app/actions/member";

export const metadata = { title: "الملف الشخصي · Profile" };

export default async function ProfilePage() {
  const { supabase, profile } = await requireMember();
  const { t, locale } = await getI18n();
  const { data: reqs } = await supabase.from("tiktok_change_requests").select("*").eq("user_id", profile.id)
    .order("created_at", { ascending: false }).limit(10)
    .returns<{ id: string; old_username: string; new_username: string; status: string; admin_reason: string | null; created_at: string }[]>();
  const pending = (reqs ?? []).find((r) => r.status === "pending");

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-3 last:border-0">
      <dt className="text-sm text-slate-500">{label}</dt><dd className="font-semibold">{children}</dd>
    </div>
  );

  return (
    <>
      <PageHeader title={t.profile.title} actions={<Link href="/settings" className="btn-secondary">{t.nav.settings}</Link>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section>
          <dl>
            <Row label={t.auth.fullName}>{profile.full_name}</Row>
            <Row label={t.dashboard.memberNo}><span className="ltr">{profile.member_no}</span></Row>
            <Row label={t.auth.email}>
              <span className="ltr">{profile.email}</span>{" "}
              <Badge tone={profile.email_verified ? "green" : "amber"}>{profile.email_verified ? t.profile.verifiedEmail : t.profile.unverified}</Badge>
            </Row>
            <Row label={t.auth.phone}>
              <span className="ltr">{profile.phone}</span>{" "}
              <Badge tone={profile.phone_verified ? "green" : "gray"}>{profile.phone_verified ? t.profile.verifiedPhone : t.profile.unverified}</Badge>
            </Row>
            <Row label={t.dashboard.accountStatus}><StatusBadge status={profile.status} labels={t.status.account} /></Row>
            <Row label={t.profile.joined}>{dateOnly(profile.created_at, locale)}</Row>
          </dl>
        </Section>

        <div className="space-y-6">
          <Section title={t.profile.tiktokAccount}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="ltr text-lg font-black text-brand-900">@{profile.tiktok_username}</span>
              <a href={tiktokProfileUrl(profile.tiktok_username)} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                {t.profile.openTiktok} <Icon name="external" className="size-4" />
              </a>
            </div>
            <p className="hint mt-3">{t.profile.tiktokNote}</p>
            {pending && <div className="mt-3"><Notice tone="warn">{t.profile.pendingTiktok}: <b className="ltr">@{pending.new_username}</b></Notice></div>}
          </Section>

          {!profile.phone_verified && (
            <Section title={t.auth.phoneVerifyTitle}>
              {env.phoneVerificationEnabled ? (
                <div className="space-y-3">
                  <ActionForm action={sendPhoneOtpAction}><SubmitButton className="btn-secondary">{t.auth.phoneVerifySend}</SubmitButton></ActionForm>
                  <ActionForm action={verifyPhoneOtpAction} className="flex flex-wrap items-end gap-2">
                    <div className="grow"><label className="label" htmlFor="token">{t.auth.code}</label>
                      <input className="input ltr" id="token" name="token" inputMode="numeric" maxLength={6} autoComplete="one-time-code" /></div>
                    <SubmitButton>{t.auth.verify}</SubmitButton>
                  </ActionForm>
                </div>
              ) : <p className="text-sm text-slate-500">{t.auth.phoneVerifyUnavailable}</p>}
            </Section>
          )}

          {(reqs ?? []).length > 0 && (
            <Section title={t.profile.tiktokHistory}>
              <ul className="space-y-2 text-sm">
                {reqs!.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="ltr">@{r.old_username} → @{r.new_username}</span>
                    <span className="flex items-center gap-2 text-xs text-slate-500">{dateTime(r.created_at, locale)} <StatusBadge status={r.status} labels={t.status.request} /></span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
