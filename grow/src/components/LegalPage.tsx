import { getI18n } from "@/lib/i18n/server";

export async function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { t } = await getI18n();
  const title = kind === "terms" ? t.legal.termsTitle : t.legal.privacyTitle;
  const items = kind === "terms" ? t.legal.terms : t.legal.privacy;
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-black text-brand-950">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">{t.legal.updated}</p>
      <div className="mt-8 space-y-6">
        {items.map(([h, body], i) => (
          <section key={i} className="card p-6">
            <h2 className="text-lg font-bold text-brand-900">{i + 1}. {h}</h2>
            <p className="mt-2 leading-8 text-slate-700">{body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
