import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env, serverEnv } from "@/lib/env";
import { renderEmail, whatsappTemplate, type NotificationEvent, type Payload } from "./templates";
import { sendEmail, sendWhatsApp, type SendResult } from "./providers";

type Claimed = {
  id: string; user_id: string; channel: "email" | "whatsapp"; event_type: NotificationEvent; payload: Payload;
  attempts: number; full_name: string; email: string; phone: string; locale: "ar" | "en"; member_no: string;
};

async function deliver(n: Claimed): Promise<SendResult> {
  const name = n.full_name.split(" ")[0] || n.full_name;
  if (n.channel === "email") {
    const mail = renderEmail({ event: n.event_type, payload: n.payload, locale: n.locale, name, siteUrl: env.siteUrl });
    return sendEmail({ to: n.email, ...mail, idempotencyKey: `grow-${n.id}` });
  }
  const tpl = whatsappTemplate({ event: n.event_type, payload: n.payload, locale: n.locale, name, siteUrl: env.siteUrl, names: serverEnv().waTemplates });
  if (!tpl) return { ok: "skipped", error: "no_whatsapp_template_for_event" };
  return sendWhatsApp({ to: n.phone, template: tpl.name, language: n.locale, params: tpl.params });
}

/** Claims and delivers queued email/WhatsApp notifications until the batch or time budget runs out. */
export async function runNotificationWorker(db: SupabaseClient, opts = { batch: 50, deadlineMs: Date.now() + 40_000 }) {
  const stats = { sent: 0, failed: 0, skipped: 0 };
  while (Date.now() < opts.deadlineMs) {
    const { data, error } = await db.rpc("claim_notifications", { p_limit: opts.batch });
    if (error) throw new Error(`claim_notifications: ${error.message}`);
    const rows = (data ?? []) as Claimed[];
    if (rows.length === 0) break;

    await Promise.all(rows.map(async (n) => {
      const r = await deliver(n);
      if (r.ok === true) {
        stats.sent++;
        await db.rpc("complete_notification", { p_id: n.id, p_outcome: "sent", p_provider_id: r.providerId });
      } else if (r.ok === "skipped") {
        stats.skipped++;
        await db.rpc("complete_notification", { p_id: n.id, p_outcome: "skipped", p_error: r.error });
      } else {
        stats.failed++;
        await db.rpc("complete_notification", { p_id: n.id, p_outcome: "failed", p_error: r.error, p_permanent: !r.retryable });
      }
    }));
    if (rows.length < opts.batch) break;
  }
  return stats;
}
