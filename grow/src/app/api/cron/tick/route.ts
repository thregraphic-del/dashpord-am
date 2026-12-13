import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { runNotificationWorker } from "@/lib/notify/worker";

// Background job runner. Call every minute (Vercel Cron, Supabase pg_cron + pg_net,
// n8n, or any scheduler) with "Authorization: Bearer $CRON_SECRET".
//  1. distributes due task batches (DB function, row-locked, safe to run concurrently)
//  2. queues reminders for unfinished tasks
//  3. delivers queued email / WhatsApp notifications with retries
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest) {
  const secret = serverEnv().cronSecret;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return Boolean(secret) && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

async function run(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const started = Date.now();
  const db = createServiceClient();

  const dist = await db.rpc("process_due_distributions", { p_limit: 25 });
  const reminders = await db.rpc("enqueue_due_reminders", { p_limit: 1000 });
  let notifications: Awaited<ReturnType<typeof runNotificationWorker>> | { error: string };
  try {
    notifications = await runNotificationWorker(db, { batch: 50, deadlineMs: started + 45_000 });
  } catch (e) {
    notifications = { error: (e as Error).message };
  }

  const body = {
    ok: !dist.error && !reminders.error && !("error" in notifications),
    distribution: dist.error ? { error: dist.error.message } : dist.data,
    reminders: reminders.error ? { error: reminders.error.message } : reminders.data,
    notifications,
    ms: Date.now() - started,
  };
  return NextResponse.json(body, { status: body.ok ? 200 : 500 });
}

export const GET = run;
export const POST = run;
