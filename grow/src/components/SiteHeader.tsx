import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { getI18n } from "@/lib/i18n/server";
import { getSession } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";

export async function SiteHeader() {
  const { t } = await getI18n();
  const signedIn = isSupabaseConfigured() ? Boolean((await getSession()).user) : false;
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Logo />
        <nav className="hidden items-center gap-1 text-sm font-semibold text-slate-600 md:flex">
          <a href="/#how" className="rounded-lg px-3 py-2 hover:bg-slate-100">{t.nav.howItWorks}</a>
          <a href="/#features" className="rounded-lg px-3 py-2 hover:bg-slate-100">{t.nav.features}</a>
          <a href="/#faq" className="rounded-lg px-3 py-2 hover:bg-slate-100">{t.nav.faq}</a>
        </nav>
        <div className="flex items-center gap-0.5 sm:gap-1.5">
          <LocaleSwitch />
          {signedIn ? (
            <Link href="/dashboard" className="btn-primary btn-sm">{t.nav.dashboard}</Link>
          ) : (
            <>
              <Link href="/login" className="btn-ghost btn-sm whitespace-nowrap">{t.common.login}</Link>
              <Link href="/register" className="btn-primary btn-sm whitespace-nowrap">{t.common.register}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export async function SiteFooter() {
  const { t } = await getI18n();
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row">
        <Logo />
        <nav className="flex flex-wrap gap-4">
          <Link href="/terms" className="hover:text-brand-700">{t.nav.terms}</Link>
          <Link href="/privacy" className="hover:text-brand-700">{t.nav.privacy}</Link>
          <a href="/#faq" className="hover:text-brand-700">{t.nav.faq}</a>
        </nav>
        <p className="ltr">© 2026 GROW</p>
      </div>
    </footer>
  );
}
