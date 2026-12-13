import { NextResponse, type NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";

// Meta webhook: GET = subscription verification, POST = message status updates.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const token = serverEnv().waVerifyToken;
  if (token && p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === token) {
    return new NextResponse(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("forbidden", { status: 403 });
}

type StatusUpdate = { id: string; status: "sent" | "delivered" | "read" | "failed"; errors?: { title?: string; code?: number }[] };

export async function POST(req: NextRequest) {
  const raw = await req.text();
  // Verify Meta's signature when the app secret is configured
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (appSecret) {
    const sig = req.headers.get("x-hub-signature-256") ?? "";
    const want = "sha256=" + createHmac("sha256", appSecret).update(raw).digest("hex");
    if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) {
      return new NextResponse("bad signature", { status: 401 });
    }
  }
  let body: { entry?: { changes?: { value?: { statuses?: StatusUpdate[] } }[] }[] };
  try { body = JSON.parse(raw); } catch { return new NextResponse("bad json", { status: 400 }); }

  const failed = (body.entry ?? []).flatMap((e) => e.changes ?? []).flatMap((c) => c.value?.statuses ?? []).filter((s) => s.status === "failed");
  if (failed.length) {
    const db = createServiceClient();
    for (const s of failed) {
      // "sent" from the API only means accepted by Meta; record later delivery failures
      await db.from("notification_logs").update({ status: "failed", last_error: `whatsapp delivery: ${s.errors?.[0]?.title ?? "failed"} (${s.errors?.[0]?.code ?? "?"})` })
        .eq("provider_message_id", s.id).eq("channel", "whatsapp");
    }
  }
  return NextResponse.json({ ok: true });
}
