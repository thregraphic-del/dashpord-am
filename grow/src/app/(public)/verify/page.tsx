import { AuthCard } from "@/components/AuthCard";
import { ActionForm, SubmitButton } from "@/components/forms";
import { resendOtpAction, verifyOtpAction } from "@/app/actions/auth";
import { getI18n } from "@/lib/i18n/server";

export const metadata = { title: "التحقق من الحساب · Verify" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { t } = await getI18n();
  const { email = "" } = await searchParams;
  return (
    <AuthCard title={t.auth.verifyTitle} subtitle={<>{t.auth.verifySubtitle} <b className="ltr">{email}</b></>}>
      <ActionForm action={verifyOtpAction}>
        <input type="hidden" name="email" value={email} />
        <div>
          <label className="label" htmlFor="token">{t.auth.code}</label>
          <input className="input ltr text-center text-2xl tracking-[0.5em]" id="token" name="token" inputMode="numeric"
            autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required placeholder="••••••" />
        </div>
        <SubmitButton className="btn-primary w-full py-3">{t.auth.verify}</SubmitButton>
      </ActionForm>
      <div className="mt-4 border-t border-slate-100 pt-4">
        <ActionForm action={resendOtpAction} className="space-y-3">
          <input type="hidden" name="email" value={email} />
          <SubmitButton className="btn-ghost w-full">{t.auth.resend}</SubmitButton>
        </ActionForm>
      </div>
    </AuthCard>
  );
}
