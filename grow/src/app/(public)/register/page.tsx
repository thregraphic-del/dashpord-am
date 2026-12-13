import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { RegisterForm } from "@/components/RegisterForm";
import { getI18n } from "@/lib/i18n/server";

export const metadata = { title: "إنشاء حساب · Register" };

export default async function RegisterPage() {
  const { t } = await getI18n();
  return (
    <AuthCard title={t.auth.registerTitle} subtitle={t.auth.registerSubtitle}
      footer={<>{t.auth.haveAccount} <Link href="/login" className="font-bold text-brand-700">{t.common.login}</Link></>}>
      <RegisterForm t={{ auth: t.auth, errors: t.errors, common: t.common, nav: t.nav, meta: t.meta }} />
    </AuthCard>
  );
}
