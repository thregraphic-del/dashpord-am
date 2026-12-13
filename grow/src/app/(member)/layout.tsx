import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { NavLink } from "@/components/NavLink";
import { Icon } from "@/components/icons";
import { logoutAction } from "@/app/actions/auth";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile, adminRole } = await requireMember();
  const { t } = await getI18n();
  const { count: unread } = await supabase
    .from("notification_logs").select("id", { count: "exact", head: true })
    .eq("user_id", profile.id).eq("channel", "in_app").is("read_at", null);

  const items = [
    { href: "/dashboard", label: t.nav.dashboard, icon: "home" },
    { href: "/tasks", label: t.nav.tasks, icon: "tasks" },
    { href: "/wallet", label: t.nav.wallet, icon: "wallet" },
    { href: "/notifications", label: t.nav.notifications, icon: "bell", badge: unread ?? 0 },
    { href: "/profile", label: t.nav.profile, icon: "user" },
  ];

  return (
    <div className="min-h-dvh pb-20 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <Logo href="/dashboard" />
          <nav className="hidden items-center gap-1 md:flex">
            {items.map((i) => (
              <NavLink key={i.href} href={i.href}
                className="relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition"
                activeClassName="bg-brand-50 text-brand-800" inactiveClassName="text-slate-600 hover:bg-slate-100">
                <Icon name={i.icon} className="size-4" />{i.label}
                {!!i.badge && <span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">{i.badge}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            {adminRole && <Link href="/admin" className="btn-secondary btn-sm"><Icon name="shield" className="size-4" />{t.nav.admin}</Link>}
            <LocaleSwitch />
            <Link href="/settings" className="btn-ghost btn-sm" aria-label={t.nav.settings}><Icon name="settings" className="size-4" /></Link>
            <form action={logoutAction}>
              <button className="btn-ghost btn-sm" aria-label={t.common.logout} title={t.common.logout}><Icon name="logout" className="size-4 rtl:-scale-x-100" /></button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>

      {/* mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        {items.map((i) => (
          <NavLink key={i.href} href={i.href} className="relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold"
            activeClassName="text-brand-700" inactiveClassName="text-slate-500">
            <Icon name={i.icon} />
            {i.label}
            {!!i.badge && <span className="absolute top-1 rounded-full bg-rose-600 px-1.5 text-[10px] text-white ltr:ml-6 rtl:mr-6">{i.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
