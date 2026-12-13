import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { locale } = await getI18n();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <LogoMark className="size-14" />
      <p className="ltr text-6xl font-black text-brand-900">404</p>
      <p className="text-slate-600">{locale === "ar" ? "الصفحة غير موجودة." : "Page not found."}</p>
      <Link href="/" className="btn-primary">{locale === "ar" ? "العودة للرئيسية" : "Back home"}</Link>
    </div>
  );
}
