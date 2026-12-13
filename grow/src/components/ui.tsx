import Link from "next/link";

const TONES: Record<string, string> = {
  green: "bg-brand-50 text-brand-800 ring-brand-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
  gray: "bg-slate-100 text-slate-700 ring-slate-200",
  violet: "bg-violet-50 text-violet-800 ring-violet-200",
};

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  active: "green", accepted: "green", credited: "green", completed: "green", paid: "green", approved: "green", sent: "green",
  running: "blue", submitted: "blue", opened: "blue", under_review: "blue", processing: "blue",
  pending: "amber", pending_review: "amber", new: "amber", assigned: "amber", paused: "amber", draft: "gray", idle: "gray",
  rejected: "red", suspended: "red", failed: "red", cancelled: "red",
  expired: "gray", archived: "gray", skipped: "gray",
};

export function Badge({ children, tone = "gray" }: { children: React.ReactNode; tone?: keyof typeof TONES }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${TONES[tone]}`}>{children}</span>;
}

export function StatusBadge({ status, labels }: { status: string; labels: Record<string, string> }) {
  return <Badge tone={STATUS_TONE[status] ?? "gray"}>{labels[status] ?? status}</Badge>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-950 sm:text-3xl">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-slate-500">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, tone = "default", hint, href }: {
  label: string; value: React.ReactNode; tone?: "default" | "brand" | "amber" | "rose"; hint?: React.ReactNode; href?: string;
}) {
  const accent = { default: "text-ink", brand: "text-brand-700", amber: "text-amber-600", rose: "text-rose-600" }[tone];
  const body = (
    <div className="card h-full p-4 transition hover:shadow-md">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className={`mt-1.5 text-2xl font-extrabold ${accent}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Section({ title, actions, children, className = "" }: {
  title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          {title && <h2 className="font-bold text-brand-950">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "success"; children: React.ReactNode }) {
  const cls = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    warn: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-rose-200 bg-rose-50 text-rose-800",
    success: "border-brand-200 bg-brand-50 text-brand-900",
  }[tone];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-slate-500">{children}</p>;
}

export function Pagination({ page, hasNext, makeHref, labels }: {
  page: number; hasNext: boolean; makeHref: (p: number) => string; labels: { next: string; previous: string };
}) {
  if (page <= 1 && !hasNext) return null;
  return (
    <nav className="mt-4 flex justify-between">
      {page > 1 ? <Link className="btn-secondary btn-sm" href={makeHref(page - 1)}>{labels.previous}</Link> : <span />}
      {hasNext && <Link className="btn-secondary btn-sm" href={makeHref(page + 1)}>{labels.next}</Link>}
    </nav>
  );
}
