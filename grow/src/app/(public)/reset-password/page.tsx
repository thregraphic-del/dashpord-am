import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
import { ActionForm, SubmitButton } from "@/components/forms";
import { resetPasswordAction } from "@/app/actions/auth";
import { getI18n } from "@/lib/i18n/server";
import { getSession } from "@/lib/auth";

export default async function ResetPasswordPage() {
  const { t } = await getI18n();
  const { user } = await getSession();
  if (!user) redirect("/forgot-password");   // the recovery link signs the user in first
  return (
    <AuthCard title={t.auth.resetTitle}>
      <ActionForm action={resetPasswordAction}>
        <div>
          <label className="label" htmlFor="password">{t.auth.newPassword}</label>
          <input className="input ltr" id="password" name="password" type="password" autoComplete="new-password" required />
          <p className="hint">{t.auth.passwordHint}</p>
        </div>
        <div>
          <label className="label" htmlFor="confirm">{t.common.confirm}</label>
          <input className="input ltr" id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </div>
        <SubmitButton className="btn-primary w-full py-3">{t.common.save}</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
