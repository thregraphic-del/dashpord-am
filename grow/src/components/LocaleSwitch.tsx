import { switchLocale } from "@/app/actions/locale";
import { getI18n } from "@/lib/i18n/server";

export async function LocaleSwitch({ className = "" }: { className?: string }) {
  const { locale, t } = await getI18n();
  return (
    <form action={switchLocale}>
      <input type="hidden" name="locale" value={locale === "ar" ? "en" : "ar"} />
      <button className={`btn-ghost btn-sm whitespace-nowrap ${className}`} type="submit" aria-label="Switch language">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
        </svg>
        {t.common.language}
      </button>
    </form>
  );
}
