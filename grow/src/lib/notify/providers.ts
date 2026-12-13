import "server-only";
import { serverEnv } from "@/lib/env";

export type SendResult =
  | { ok: true; providerId: string | null }
  | { ok: false; retryable: boolean; error: string }
  | { ok: "skipped"; error: string };

/** Resend — https://resend.com/docs/api-reference/emails/send-email */
export async function sendEmail(msg: { to: string; subject: string; html: string; text: string; idempotencyKey: string }): Promise<SendResult> {
  const { resendKey, emailFrom } = serverEnv();
  if (!resendKey || !emailFrom) return { ok: "skipped", error: "resend_not_configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": msg.idempotencyKey },
      body: JSON.stringify({ from: emailFrom, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (res.ok) return { ok: true, providerId: body.id ?? null };
    return { ok: false, retryable: res.status === 429 || res.status >= 500, error: `resend ${res.status}: ${body.message ?? ""}`.slice(0, 500) };
  } catch (e) {
    return { ok: false, retryable: true, error: `resend network: ${(e as Error).message}`.slice(0, 500) };
  }
}

/** WhatsApp Business Cloud API — template messages only (required outside the 24h window). */
export async function sendWhatsApp(msg: { to: string; template: string; language: "ar" | "en"; params: string[] }): Promise<SendResult> {
  const { waToken, waPhoneId, waVersion } = serverEnv();
  if (!waToken || !waPhoneId) return { ok: "skipped", error: "whatsapp_not_configured" };
  try {
    const res = await fetch(`https://graph.facebook.com/${waVersion}/${waPhoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${waToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: msg.to.replace(/^\+/, ""),
        type: "template",
        template: {
          name: msg.template,
          language: { code: msg.language },
          components: [{ type: "body", parameters: msg.params.map((text) => ({ type: "text", text: text.slice(0, 1000) })) }],
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } };
    if (res.ok) return { ok: true, providerId: body.messages?.[0]?.id ?? null };
    // 131026 = recipient not on WhatsApp; 132001 = template missing: retrying won't help
    const permanent = [131026, 132000, 132001, 132005, 132007, 131051].includes(body.error?.code ?? -1);
    return { ok: false, retryable: !permanent && (res.status === 429 || res.status >= 500),
      error: `whatsapp ${res.status}: ${body.error?.message ?? ""}`.slice(0, 500) };
  } catch (e) {
    return { ok: false, retryable: true, error: `whatsapp network: ${(e as Error).message}`.slice(0, 500) };
  }
}
