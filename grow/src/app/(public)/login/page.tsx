import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { ActionForm, SubmitButton } from "@/components/forms";
import { loginAction } from "@/app/actions/auth";
import { getI18n } from "@/lib/i18n/server";

export const metadata = { title: "تسجيل الدخول · Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { t } = await getI18n();
  const { next } = await searchParams;
  return (
    <AuthCard title={t.auth.loginTitle} subtitle={t.auth.loginSubtitle}
      footer={<>{t.auth.noAccount} <Link href="/register" className="font-bold text-brand-700">{t.common.register}</Link></>}>
      <ActionForm action={loginAction}>
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <div>
          <label className="label" htmlFor="email">{t.auth.email}</label>
          <input className="input ltr" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">{t.auth.password}</label>
            <Link href="/forgot-password" className="mb-1.5 text-xs font-semibold text-brand-700">{t.auth.forgot}</Link>
          </div>
          <input className="input ltr" id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <SubmitButton className="btn-primary w-full py-3">{t.common.login}</SubmitButton>
      </ActionForm>
    </AuthCard>
  );
}
