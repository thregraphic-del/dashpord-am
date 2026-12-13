import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { PageHeader, Section } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { changePasswordAction, requestTiktokChangeAction, updatePreferencesAction, updateProfileAction } from "@/app/actions/member";

export const metadata = { title: "الإعدادات · Settings" };

type Prefs = Record<"email_enabled" | "whatsapp_enabled" | "notify_new_task" | "notify_reminders" | "notify_reviews" | "notify_rewards" | "notify_withdrawals", boolean>;

export default async function SettingsPage() {
  const { supabase, profile } = await requireMember();
  const { t } = await getI18n();
  const { data: prefs } = await supabase.from("notification_preferences").select("*").eq("user_id", profile.id).single<Prefs>();

  const Toggle = ({ name, label, hint }: { name: keyof Prefs; label: string; hint?: string }) => (
    <label className="flex items-start justify-between gap-4 py-2.5">
      <span><span className="text-sm font-semibold">{label}</span>{hint && <span className="hint block">{hint}</span>}</span>
      <input type="checkbox" name={name} defaultChecked={prefs?.[name] ?? false} className="mt-1 size-5 shrink-0 accent-brand-600" />
    </label>
  );

  return (
    <>
      <PageHeader title={t.settings.title} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t.settings.personal}>
          <ActionForm action={updateProfileAction}>
            <div><label className="label" htmlFor="full_name">{t.auth.fullName}</label>
              <input className="input" id="full_name" name="full_name" defaultValue={profile.full_name} required /></div>
            <div><label className="label" htmlFor="phone">{t.auth.phone}</label>
              <input className="input ltr" id="phone" name="phone" defaultValue={profile.phone} required placeholder="+9665XXXXXXXX" />
              <p className="hint">{t.settings.phoneChangeNote}</p></div>
            <div><label className="label">{t.auth.email}</label><input className="input ltr" value={profile.email} disabled readOnly /></div>
            <SubmitButton>{t.common.save}</SubmitButton>
          </ActionForm>
        </Section>

        <Section title={t.settings.tiktokChange}>
          <ActionForm action={requestTiktokChangeAction} resetOnSuccess>
            <p className="text-sm text-slate-600">{t.settings.tiktokChangeHint}</p>
            <p className="text-sm">{t.profile.tiktokAccount}: <b className="ltr">@{profile.tiktok_username}</b></p>
            <div><label className="label" htmlFor="tiktok_username">{t.auth.tiktok}</label>
              <input className="input ltr" id="tiktok_username" name="tiktok_username" placeholder="@username" autoCapitalize="none" required /></div>
            <SubmitButton>{t.settings.requestChange}</SubmitButton>
          </ActionForm>
        </Section>

        <Section title={t.settings.notifications}>
          <ActionForm action={updatePreferencesAction} className="space-y-1">
            <div className="divide-y divide-slate-100">
              <Toggle name="email_enabled" label={t.settings.emailChannel} />
              <Toggle name="whatsapp_enabled" label={t.settings.whatsappChannel} hint={t.settings.whatsappConsent} />
            </div>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50 px-4">
              {(Object.keys(t.settings.events) as (keyof typeof t.settings.events)[]).map((k) => (
                <Toggle key={k} name={k} label={t.settings.events[k]} />
              ))}
            </div>
            <div className="pt-3"><SubmitButton>{t.common.save}</SubmitButton></div>
          </ActionForm>
        </Section>

        <Section title={t.settings.changePassword}>
          <ActionForm action={changePasswordAction} resetOnSuccess>
            <div><label className="label" htmlFor="password">{t.auth.newPassword}</label>
              <input className="input ltr" id="password" name="password" type="password" autoComplete="new-password" required />
              <p className="hint">{t.auth.passwordHint}</p></div>
            <div><label className="label" htmlFor="confirm">{t.common.confirm}</label>
              <input className="input ltr" id="confirm" name="confirm" type="password" autoComplete="new-password" required /></div>
            <SubmitButton>{t.common.save}</SubmitButton>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}
