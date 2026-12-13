import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";

const FEATURE_ICONS = [
  "M12 3v18M7 8h7.5a3.5 3.5 0 0 1 0 7H7",           // reward
  "M3 7h18v12H3zM3 11h18M16 15h2",                     // wallet
  "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4", // bell
  "M12 21s-8-4.5-8-11a5 5 0 0 1 8-4 5 5 0 0 1 8 4c0 6.5-8 11-8 11Z", // heart
  "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",        // shield
  "M4 5h8M8 3v2M5 13c3-3 5-6 6-8M7 9c1 2 3 4 5 5M13 21l4-10 4 10M14.5 17h5", // language
];

export default async function HomePage() {
  const { t } = await getI18n();
  const h = t.home;
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-950 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-40 [background:radial-gradient(60%_60%_at_80%_10%,#10b981_0%,transparent_60%),radial-gradient(40%_50%_at_10%_90%,#a3e635_0%,transparent_60%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="ltr mb-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-widest text-sprout ring-1 ring-white/20">
              GROW — Join. Complete. Earn.
            </p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl">{h.title}</h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-emerald-50/85">{h.subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="btn bg-sprout px-6 py-3 text-base text-brand-950 hover:bg-lime-300">{h.ctaRegister}</Link>
              <Link href="/login" className="btn border border-white/30 px-6 py-3 text-base text-white hover:bg-white/10">{h.ctaLogin}</Link>
            </div>
          </div>
          {/* Product preview */}
          <div className="rounded-3xl bg-white/10 p-4 ring-1 ring-white/20 backdrop-blur">
            <div className="rounded-2xl bg-white p-5 text-ink shadow-2xl">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-slate-500">{t.wallet.title}</p>
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">GRW-001024</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-brand-800">{t.wallet.available}</p><p className="ltr text-2xl font-black text-brand-700">12.00</p></div>
                <div className="rounded-xl bg-amber-50 p-3"><p className="text-xs text-amber-800">{t.wallet.pending}</p><p className="ltr text-2xl font-black text-amber-600">3.00</p></div>
              </div>
              <div className="mt-4 space-y-2">
                {[t.status.reward.credited, t.status.reward.pending, t.status.reward.credited].map((s, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                    <span className="font-semibold">{t.tasks.reward} #{3 - i}</span>
                    <span className={i === 1 ? "text-amber-600" : "text-brand-700"}>+1.00 · {s}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About */}
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-brand-950 sm:text-3xl">{h.aboutTitle}</h2>
        <p className="mt-4 text-lg leading-8 text-slate-600">{h.about}</p>
      </section>

      {/* Steps */}
      <section id="how" className="scroll-mt-20 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-extrabold text-brand-950 sm:text-3xl">{h.stepsTitle}</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {h.steps.map((s, i) => (
              <li key={i} className="card relative p-6">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-600 text-lg font-black text-white">{i + 1}</span>
                <h3 className="mt-4 text-lg font-bold">{s.t}</h3>
                <p className="mt-2 leading-7 text-slate-600">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-extrabold text-brand-950 sm:text-3xl">{h.featuresTitle}</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {h.features.map((f, i) => (
              <div key={i} className="card p-6">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={FEATURE_ICONS[i]} />
                  </svg>
                </span>
                <h3 className="mt-4 font-bold">{f.t}</h3>
                <p className="mt-1.5 leading-7 text-slate-600">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 bg-white py-16">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-2xl font-extrabold text-brand-950 sm:text-3xl">{h.faqTitle}</h2>
          <div className="mt-8 space-y-3">
            {h.faq.map((f, i) => (
              <details key={i} className="group card p-5 open:shadow-md">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold">
                  {f.q}
                  <span className="text-brand-600 transition group-open:rotate-45" aria-hidden="true">＋</span>
                </summary>
                <p className="mt-3 leading-7 text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4">
          <div className="rounded-3xl bg-gradient-to-br from-brand-700 to-brand-950 px-6 py-12 text-center text-white">
            <h2 className="text-3xl font-black">{h.finalCta}</h2>
            <p className="ltr mt-2 font-semibold tracking-widest text-sprout">Join. Complete. Earn.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="btn bg-sprout px-6 py-3 text-base text-brand-950 hover:bg-lime-300">{t.common.register}</Link>
              <Link href="/login" className="btn border border-white/30 px-6 py-3 text-base hover:bg-white/10">{t.common.login}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
