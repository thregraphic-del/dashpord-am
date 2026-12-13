import "server-only";
import { cookies } from "next/headers";
import { dictionaries, defaultLocale, type Locale } from "./dict";

export const LOCALE_COOKIE = "grow_locale";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return v === "en" || v === "ar" ? v : defaultLocale;
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: dictionaries[locale], dir: locale === "ar" ? ("rtl" as const) : ("ltr" as const) };
}
