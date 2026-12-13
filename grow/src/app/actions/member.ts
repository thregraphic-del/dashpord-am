"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { env } from "@/lib/env";
import { dbErrorKey } from "@/lib/errors";
import { encryptSecret } from "@/lib/crypto";
import { firstError, phoneSchema, submissionSchema, tiktokSchema, withdrawalSchema, passwordSchema } from "@/lib/validation";
import type { FormState } from "@/components/forms";

async function fail(key: string): Promise<FormState> {
  const { t } = await getI18n();
  const errs = t.errors as Record<string, string>;
  return { error: errs[key] ?? errs.unexpected };
}

async function userClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function submitReviewAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = submissionSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  const { supabase } = await userClient();
  const { error } = await supabase.rpc("submit_task", {
    p_assignment_id: d.assignment_id, p_watched_fully: d.watched_fully, p_clarity: d.clarity,
    p_enjoyment: d.enjoyment, p_liked_most: d.liked_most, p_improvement: d.improvement,
    p_overall: d.overall, p_notes: d.notes || null,
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  redirect(`/tasks/${d.assignment_id}?submitted=1`);
}

export async function requestWithdrawalAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = withdrawalSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  let encrypted: string;
  try {
    encrypted = encryptSecret(d.iban);
  } catch {
    return fail("service_unavailable");   // BANK_DATA_ENCRYPTION_KEY missing: never store a clear IBAN
  }
  const { supabase } = await userClient();
  const { error } = await supabase.rpc("request_withdrawal", {
    p_amount: d.amount, p_bank_name: d.bank_name, p_account_holder: d.account_holder,
    p_iban_encrypted: encrypted, p_iban_last4: d.iban.slice(-4),
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/wallet");
  redirect("/wallet?withdrawal=1");
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({
    full_name: z.string().trim().min(2, "name_required").max(120, "name_required"),
    phone: phoneSchema,
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { supabase, user } = await userClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/", "layout");
  const { t } = await getI18n();
  return { success: t.common.saved };
}

export async function requestTiktokChangeAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = tiktokSchema.safeParse(String(fd.get("tiktok_username") ?? ""));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { supabase } = await userClient();
  const { data, error } = await supabase.rpc("request_tiktok_change", { p_new_username: parsed.data });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/settings");
  revalidatePath("/profile");
  const { t } = await getI18n();
  return { success: (data as { status: string }).status === "applied" ? t.settings.changeApplied : t.settings.changeRequested };
}

const PREF_KEYS = ["email_enabled", "whatsapp_enabled", "notify_new_task", "notify_reminders", "notify_reviews", "notify_rewards", "notify_withdrawals"] as const;

export async function updatePreferencesAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await userClient();
  const update = Object.fromEntries(PREF_KEYS.map((k) => [k, fd.get(k) === "on"]));
  const { error } = await supabase.from("notification_preferences").update(update).eq("user_id", user.id);
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/settings");
  const { t } = await getI18n();
  return { success: t.common.saved };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const pw = passwordSchema.safeParse(String(fd.get("password") ?? ""));
  if (!pw.success) return fail(firstError(pw.error));
  if (fd.get("password") !== fd.get("confirm")) return fail("password_mismatch");
  const { supabase } = await userClient();
  const { error } = await supabase.auth.updateUser({ password: pw.data });
  if (error) return fail(dbErrorKey(error));
  const { t } = await getI18n();
  return { success: t.settings.passwordChanged };
}

export async function markAllReadAction() {
  const { supabase } = await userClient();
  await supabase.rpc("mark_notifications_read", { p_ids: null });
  revalidatePath("/", "layout");
}

// --- Phone verification (only when an SMS provider is configured in Supabase Auth) ---
export async function sendPhoneOtpAction(_: FormState): Promise<FormState> {
  if (!env.phoneVerificationEnabled) return fail("service_unavailable");
  const { supabase, user } = await userClient();
  const { data: p } = await supabase.from("profiles").select("phone").eq("id", user.id).single();
  if (!p) return fail("unexpected");
  const { error } = await supabase.auth.updateUser({ phone: p.phone });
  if (error) return fail(dbErrorKey(error));
  const { t } = await getI18n();
  return { success: t.auth.resent };
}

export async function verifyPhoneOtpAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!env.phoneVerificationEnabled) return fail("service_unavailable");
  const token = String(fd.get("token") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) return fail("invalid_code");
  const { supabase, user } = await userClient();
  const { data: p } = await supabase.from("profiles").select("phone").eq("id", user.id).single();
  if (!p) return fail("unexpected");
  const { error } = await supabase.auth.verifyOtp({ phone: p.phone, token, type: "phone_change" });
  if (error) return fail("invalid_code");
  const { data: ok } = await supabase.rpc("sync_phone_verification");
  revalidatePath("/profile");
  const { t } = await getI18n();
  return ok ? { success: t.auth.phoneVerified } : fail("invalid_code");
}
