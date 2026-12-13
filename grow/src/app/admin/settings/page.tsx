import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { serverEnv, env } from "@/lib/env";
import { Badge, Notice, PageHeader, Section } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { addAdminAction, removeAdminAction, updateSettingsAction } from "@/app/actions/admin";

export const metadata = { title: "إعدادات المنصة · Settings" };

type Settings = {
  batch_size: number; batch_interval_minutes: number; max_batch_retries: number; default_reward: number; min_withdrawal: number;
  new_member_status: string; auto_credit_on_approval: boolean; require_tiktok_change_review: boolean; reminder_after_hours: number;
  notification_max_attempts: number; email_notifications_enabled: boolean; whatsapp_notifications_enabled: boolean;
};

export default async function SettingsPage() {
  const { supabase, adminRole, user } = await requireAdmin("manager");
  const { t } = await getI18n();
  const S = t.admin.settings;
  const [{ data: s }, { data: admins }] = await Promise.all([
    supabase.from("platform_settings").select("*").single<Settings>(),
    supabase.from("admin_users").select("user_id, role, profiles(full_name, email)")
      .returns<{ user_id: string; role: "super_admin" | "admin" | "reviewer"; profiles: { full_name: string; email: string } | null }[]>(),
  ]);
  if (!s) return null;
  const e = serverEnv();
  const integrations: [string, boolean][] = [
    ["Supabase (service role)", Boolean(env.supabaseUrl && e.serviceRoleKey)],
    ["Cron secret", Boolean(e.cronSecret)],
    ["Bank data encryption key", Buffer.from(e.bankKey, "base64").length === 32],
    ["Resend (email)", Boolean(e.resendKey && e.emailFrom)],
    ["WhatsApp Business Cloud API", Boolean(e.waToken && e.waPhoneId)],
    ["Phone verification (Supabase SMS)", env.phoneVerificationEnabled],
  ];
  const Num = ({ name, label, step = "1", min = "1" }: { name: keyof Settings; label: string; step?: string; min?: string }) => (
    <div><label className="label" htmlFor={name}>{label}</label><input className="input ltr" id={name} name={name} type="number" step={step} min={min} required defaultValue={String(s[name])} /></div>
  );
  const Check = ({ name, label }: { name: keyof Settings; label: string }) => (
    <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name={name} defaultChecked={Boolean(s[name])} className="size-4 accent-brand-600" />{label}</label>
  );

  return (
    <>
      <PageHeader title={S.title} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Section>
          <ActionForm action={updateSettingsAction} className="space-y-6">
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 font-bold text-brand-900">{S.distribution}</legend>
              <Num name="batch_size" label={S.batchSize} />
              <Num name="batch_interval_minutes" label={S.interval} />
              <Num name="max_batch_retries" label={S.retries} min="0" />
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 font-bold text-brand-900">{S.rewards}</legend>
              <Num name="default_reward" label={S.defaultReward} step="0.01" min="0.01" />
              <Num name="min_withdrawal" label={S.minWithdrawal} step="0.01" min="0.01" />
              <Check name="auto_credit_on_approval" label={S.autoCredit} />
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 font-bold text-brand-900">{S.members}</legend>
              <div><label className="label" htmlFor="new_member_status">{S.newStatus}</label>
                <select className="input" id="new_member_status" name="new_member_status" defaultValue={s.new_member_status}>
                  <option value="active">{t.status.account.active}</option><option value="pending_review">{t.status.account.pending_review}</option>
                </select></div>
              <Check name="require_tiktok_change_review" label={S.tiktokReview} />
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 font-bold text-brand-900">{S.notifications}</legend>
              <Num name="reminder_after_hours" label={S.reminderHours} />
              <Num name="notification_max_attempts" label={S.maxAttempts} />
              <Check name="email_notifications_enabled" label={S.emailOn} />
              <Check name="whatsapp_notifications_enabled" label={S.whatsappOn} />
            </fieldset>
            <SubmitButton>{t.common.save}</SubmitButton>
          </ActionForm>
        </Section>

        <div className="space-y-6">
          <Section title={S.integrations}>
            <ul className="space-y-2 text-sm">
              {integrations.map(([name, ok]) => (
                <li key={name} className="flex items-center justify-between gap-2"><span className="ltr">{name}</span><Badge tone={ok ? "green" : "gray"}>{ok ? S.configured : S.notConfigured}</Badge></li>
              ))}
            </ul>
            <div className="mt-4"><Notice tone="info">{S.integrationsNote}</Notice></div>
          </Section>

          <Section title={S.admins}>
            <ul className="divide-y divide-slate-100 text-sm">
              {(admins ?? []).map((a) => (
                <li key={a.user_id} className="flex items-center justify-between gap-2 py-2.5">
                  <span><b>{a.profiles?.full_name}</b><span className="ltr block text-xs text-slate-500">{a.profiles?.email}</span></span>
                  <span className="flex items-center gap-2">
                    <Badge tone="violet">{t.admin.roles[a.role]}</Badge>
                    {adminRole === "super_admin" && a.user_id !== user.id && (
                      <form action={removeAdminAction}><input type="hidden" name="user_id" value={a.user_id} /><button className="btn-ghost btn-sm text-rose-600">✕</button></form>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {adminRole === "super_admin" && (
              <ActionForm action={addAdminAction} className="mt-4 space-y-2 border-t border-slate-100 pt-4" resetOnSuccess>
                <input name="email" type="email" className="input ltr" placeholder={t.auth.email} required />
                <div className="flex gap-2">
                  <select name="role" className="input" defaultValue="reviewer">
                    {Object.entries(t.admin.roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <SubmitButton className="btn-primary shrink-0">+</SubmitButton>
                </div>
              </ActionForm>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
