import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { NavLink } from "@/components/NavLink";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui";
import { logoutAction } from "@/app/actions/auth";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { adminRole, profile } = await requireAdmin("reviewer");
  const { t } = await getI18n();
  const manager = adminRole !== "reviewer";
  const items = [
    { href: "/admin", label: t.nav.overview, icon: "chart", exact: true },
    { href: "/admin/reviews", label: t.nav.reviews, icon: "check" },
    { href: "/admin/members", label: t.nav.members, icon: "users" },
    ...(manager ? [
      { href: "/admin/tasks", label: t.nav.adminTasks, icon: "tasks" },
      { href: "/admin/withdrawals", label: t.nav.withdrawals, icon: "cash" },
      { href: "/admin/settings", label: t.nav.platformSettings, icon: "settings" },
    ] : []),
  ];
  const link = "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition whitespace-nowrap";

  return (
    <div className="min-h-dvh bg-slate-100/70 lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 z-30 bg-brand-950 text-white lg:h-dvh">
        <div className="flex items-center justify-between gap-2 px-4 py-4">
          <Logo href="/admin" light />
          <Badge tone="green">{t.admin.roles[adminRole]}</Badge>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {items.map((i) => (
            <NavLink key={i.href} href={i.href} exact={i.exact} className={link}
              activeClassName="bg-white/15 text-white" inactiveClassName="text-emerald-100/80 hover:bg-white/10">
              <Icon name={i.icon} className="size-4" />{i.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden border-t border-white/10 px-3 py-3 lg:absolute lg:inset-x-0 lg:bottom-0 lg:block">
          <p className="truncate px-3 text-xs text-emerald-100/70">{profile.full_name}</p>
          <Link href="/dashboard" className={`${link} text-emerald-100/80 hover:bg-white/10`}><Icon name="home" className="size-4" />{t.nav.memberArea}</Link>
          <form action={logoutAction}><button className={`${link} w-full text-emerald-100/80 hover:bg-white/10`}><Icon name="logout" className="size-4 rtl:-scale-x-100" />{t.common.logout}</button></form>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="flex items-center justify-end gap-2 border-b border-slate-200 bg-white px-4 py-2">
          <Link href="/dashboard" className="btn-ghost btn-sm lg:hidden">{t.nav.memberArea}</Link>
          <LocaleSwitch />
        </div>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
