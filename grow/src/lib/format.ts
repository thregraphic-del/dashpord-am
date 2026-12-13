import type { Locale } from "@/lib/i18n/dict";

const tag = (l: Locale) => (l === "ar" ? "ar-SA-u-nu-latn" : "en-GB");

export function money(amount: number | string | null | undefined, locale: Locale): string {
  const n = Number(amount ?? 0);
  const v = new Intl.NumberFormat(tag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return locale === "ar" ? `${v} ر.س` : `SAR ${v}`;
}

export function num(n: number | string | null | undefined, locale: Locale): string {
  return new Intl.NumberFormat(tag(locale)).format(Number(n ?? 0));
}

export function dateTime(d: string | Date | null | undefined, locale: Locale): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }).format(new Date(d));
}

export function dateOnly(d: string | Date | null | undefined, locale: Locale): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeZone: "Asia/Riyadh" }).format(new Date(d));
}

/** value for <input type="datetime-local"> in Riyadh time */
export function toLocalInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  const date = new Date(new Date(d).getTime() + 3 * 3600_000);
  return date.toISOString().slice(0, 16);
}

/** parse <input type="datetime-local"> as Riyadh time (UTC+3, no DST) */
export function fromLocalInput(v: string | null | undefined): string | null {
  if (!v) return null;
  return new Date(`${v}:00+03:00`).toISOString();
}
