import { dictionaries, fmt, type Locale } from "@/lib/i18n/dict";

export type NotificationEvent =
  | "welcome" | "task_assigned" | "task_reminder" | "submission_accepted" | "submission_rejected"
  | "reward_credited" | "withdrawal_updated" | "account_status_changed";

export type Payload = Record<string, unknown>;

/** Where the member should land when opening the notification. */
export function notificationPath(event: NotificationEvent, p: Payload): string {
  switch (event) {
    case "task_assigned":
    case "task_reminder":
      return p.assignment_id ? `/tasks/${p.assignment_id}` : "/tasks";
    case "submission_accepted":
    case "submission_rejected":
      return "/tasks";
    case "reward_credited":
      return "/wallet/transactions";
    case "withdrawal_updated":
      return "/wallet";
    default:
      return "/dashboard";
  }
}

/** Localised one-line text (in-app inbox, email body, WhatsApp fallback). */
export function notificationText(event: NotificationEvent, p: Payload, locale: Locale): string {
  const t = dictionaries[locale];
  const vars: Payload = { ...p };
  if (event === "withdrawal_updated" && typeof p.status === "string")
    vars.status = (t.status.withdrawal as Record<string, string>)[p.status] ?? p.status;
  if (event === "account_status_changed" && typeof p.status === "string")
    vars.status = (t.status.account as Record<string, string>)[p.status] ?? p.status;
  if (typeof p.amount === "number" || typeof p.amount === "string") vars.amount = Number(p.amount).toFixed(2);
  return fmt(t.notifications.events[event], vars);
}

const SUBJECTS: Record<Locale, Record<NotificationEvent, string>> = {
  ar: {
    welcome: "أهلًا بك في GROW", task_assigned: "مهمة جديدة بانتظارك", task_reminder: "تذكير بمهمة لم تُكملها",
    submission_accepted: "تم قبول تقييمك", submission_rejected: "تحديث بخصوص تقييمك", reward_credited: "أُضيفت مكافأة إلى رصيدك",
    withdrawal_updated: "تحديث حالة طلب السحب", account_status_changed: "تحديث حالة حسابك",
  },
  en: {
    welcome: "Welcome to GROW", task_assigned: "A new task is waiting for you", task_reminder: "Reminder: unfinished task",
    submission_accepted: "Your review was accepted", submission_rejected: "An update on your review", reward_credited: "A reward was added to your wallet",
    withdrawal_updated: "Withdrawal request update", account_status_changed: "Your account status changed",
  },
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderEmail(opts: {
  event: NotificationEvent; payload: Payload; locale: Locale; name: string; siteUrl: string;
}) {
  const { event, payload, locale, name, siteUrl } = opts;
  const rtl = locale === "ar";
  const text = notificationText(event, payload, locale);
  const link = new URL(notificationPath(event, payload), siteUrl).toString();
  const hello = rtl ? `مرحبًا ${name}،` : `Hi ${name},`;
  const cta = rtl ? "فتح GROW" : "Open GROW";
  const footer = rtl
    ? "تلقيت هذه الرسالة لأنك وافقت على إشعارات GROW. يمكنك تعديل التفضيلات من إعدادات حسابك."
    : "You received this because you opted in to GROW notifications. Change your preferences in account settings.";
  const html = `<!doctype html><html lang="${locale}" dir="${rtl ? "rtl" : "ltr"}"><body style="margin:0;background:#f1f5f4;font-family:Tahoma,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#064e3b;padding:20px 28px;color:#fff;font-size:22px;font-weight:bold;letter-spacing:2px">GROW <span style="color:#a3e635;font-size:13px;letter-spacing:0;font-weight:normal">Join. Complete. Earn.</span></td></tr>
<tr><td style="padding:28px;text-align:${rtl ? "right" : "left"};line-height:1.8;font-size:16px">
<p style="margin:0 0 12px">${esc(hello)}</p><p style="margin:0 0 24px">${esc(text)}</p>
<a href="${esc(link)}" style="display:inline-block;background:#059669;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">${cta}</a>
</td></tr><tr><td style="padding:16px 28px;background:#f8fafc;color:#64748b;font-size:12px;text-align:${rtl ? "right" : "left"}">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: SUBJECTS[locale][event], html, text: `${hello}\n\n${text}\n\n${link}` };
}

/**
 * WhatsApp template + body parameters. Templates must be created and approved
 * in Meta WhatsApp Manager with exactly these placeholders (see README).
 * Returns null for events that are email/in-app only.
 */
export function whatsappTemplate(opts: {
  event: NotificationEvent; payload: Payload; locale: Locale; name: string; siteUrl: string;
  names: { task_assigned: string; task_reminder: string; review_result: string; reward_credited: string; withdrawal_updated: string };
}): { name: string; params: string[] } | null {
  const { event, payload: p, locale, name, siteUrl, names } = opts;
  const t = dictionaries[locale];
  const link = new URL(notificationPath(event, p), siteUrl).toString();
  const title = String(p.task_title ?? "");
  const amount = Number(p.amount ?? 0).toFixed(2);
  switch (event) {
    case "task_assigned": return { name: names.task_assigned, params: [name, title, link] };
    case "task_reminder": return { name: names.task_reminder, params: [name, title, link] };
    case "submission_accepted":
    case "submission_rejected":
      return { name: names.review_result, params: [name, title, t.status.submission[event === "submission_accepted" ? "accepted" : "rejected"], link] };
    case "reward_credited": return { name: names.reward_credited, params: [name, amount, link] };
    case "withdrawal_updated":
      return { name: names.withdrawal_updated, params: [name, amount, (t.status.withdrawal as Record<string, string>)[String(p.status)] ?? String(p.status), link] };
    default: return null;
  }
}
