import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { ActionForm, SubmitButton } from "@/components/forms";
import { forgotPasswordAction } from "@/app/actions/auth";
import { getI18n } from "@/lib/i18n/server";

export const metadata = { title: "استعادة كلمة المرور · Reset password" };

export default async function ForgotPage() {
  const { t } = await getI18n();
  return (
    <AuthCard title={t.auth.forgotTitle} subtitle={t.auth.forgotSubtitle}
      footer={<Link href="/login" className="font-bold text-brand-700">{t.common.back}</Link>}>
      <ActionForm action={forgotPasswordAction}>
        <div>
          <label className="label" htmlFor="email">{t.auth.email}</label>
          <input className="input ltr" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <SubmitButton className="btn-primary w-full py-3">{t.auth.sendReset}</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
