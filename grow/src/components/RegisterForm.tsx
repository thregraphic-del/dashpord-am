"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { registerAction } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/forms";
import type { Dict } from "@/lib/i18n/dict";
import { isValidTikTok, normalizeTikTok } from "@/lib/tiktok";

const COUNTRY_CODES = [
  ["+966", "🇸🇦 +966"], ["+971", "🇦🇪 +971"], ["+965", "🇰🇼 +965"], ["+973", "🇧🇭 +973"], ["+974", "🇶🇦 +974"],
  ["+968", "🇴🇲 +968"], ["+20", "🇪🇬 +20"], ["+962", "🇯🇴 +962"], ["+961", "🇱🇧 +961"], ["+964", "🇮🇶 +964"],
  ["+212", "🇲🇦 +212"], ["+216", "🇹🇳 +216"], ["+213", "🇩🇿 +213"], ["+249", "🇸🇩 +249"], ["+967", "🇾🇪 +967"],
  ["+90", "🇹🇷 +90"], ["+44", "🇬🇧 +44"], ["+1", "🇺🇸 +1"],
];

export function RegisterForm({ t }: { t: Pick<Dict, "auth" | "errors" | "common" | "nav" | "meta"> }) {
  const [state, action] = useActionState(registerAction, null);
  const [tiktok, setTiktok] = useState("");
  const [check, setCheck] = useState<"idle" | "invalid" | "checking" | "available" | "taken">("idle");

  useEffect(() => {
    if (!tiktok) return setCheck("idle");
    if (!tiktok.startsWith("@") || !isValidTikTok(tiktok)) return setCheck("invalid");
    setCheck("checking");
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/tiktok-available?u=${encodeURIComponent(normalizeTikTok(tiktok))}`, { signal: ctrl.signal });
        const j = (await r.json()) as { available: boolean | null };
        setCheck(j.available === null ? "idle" : j.available ? "available" : "taken");
      } catch { /* aborted */ }
    }, 400);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [tiktok]);

  return (
    <form action={action} className="space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="full_name">{t.auth.fullName}</label>
        <input className="input" id="full_name" name="full_name" autoComplete="name" required maxLength={120} />
      </div>
      <div>
        <label className="label" htmlFor="email">{t.auth.email}</label>
        <input className="input ltr" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="phone_local">{t.auth.phone}</label>
        <div className="ltr flex gap-2">
          <select className="input w-32 shrink-0" name="country_code" aria-label={t.auth.countryCode} defaultValue="+966">
            {COUNTRY_CODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input className="input" id="phone_local" name="phone_local" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="5X XXX XXXX" required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="password">{t.auth.password}</label>
        <input className="input ltr" id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <p className="hint">{t.auth.passwordHint}</p>
      </div>
      <div>
        <label className="label" htmlFor="tiktok_username">
          {t.auth.tiktok} <span className="text-rose-600">*</span>
        </label>
        <input
          className="input ltr" id="tiktok_username" name="tiktok_username" required placeholder="@username"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} value={tiktok}
          onChange={(e) => setTiktok(e.target.value.trim())} aria-invalid={check === "invalid" || check === "taken"}
        />
        <p className="hint">{t.auth.tiktokHint}</p>
        {check === "invalid" && <p className="mt-1 text-xs font-semibold text-rose-600">{tiktok.startsWith("@") ? t.errors.invalid_tiktok_username : t.errors.tiktok_needs_at}</p>}
        {check === "available" && <p className="mt-1 text-xs font-semibold text-brand-700">✓ {t.auth.tiktokAvailable}</p>}
        {check === "taken" && <p className="mt-1 text-xs font-semibold text-rose-600">{t.auth.tiktokTaken}</p>}
      </div>

      <fieldset className="space-y-2 rounded-xl bg-slate-50 p-4">
        <legend className="sr-only">{t.auth.notifyTitle}</legend>
        <p className="text-sm font-semibold text-slate-700">{t.auth.notifyTitle}</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_email" defaultChecked className="size-4 accent-brand-600" /> {t.auth.notifyEmail}</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify_whatsapp" className="size-4 accent-brand-600" /> {t.auth.notifyWhatsapp}</label>
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="terms" required className="mt-0.5 size-4 accent-brand-600" />
        <span>
          {t.auth.terms} (<Link href="/terms" target="_blank" className="font-semibold text-brand-700 underline">{t.nav.terms}</Link>{t.meta.dir === "rtl" ? "،" : ","}{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-brand-700 underline">{t.nav.privacy}</Link>)
        </span>
      </label>

      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full py-3">{t.common.register}</SubmitButton>
    </form>
  );
}
