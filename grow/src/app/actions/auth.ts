"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { env, isSupabaseConfigured } from "@/lib/env";
import { registerSchema, buildPhone, firstError, passwordSchema } from "@/lib/validation";
import { dbErrorKey } from "@/lib/errors";
import type { FormState } from "@/components/forms";

type ErrKey = keyof Awaited<ReturnType<typeof getI18n>>["t"]["errors"];
async function fail(key: string): Promise<FormState> {
  const { t } = await getI18n();
  return { error: t.errors[(key in t.errors ? key : "unexpected") as ErrKey] };
}

/** Only allow same-site relative redirects. */
function safeNext(raw: FormDataEntryValue | null, fallback = "/dashboard") {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return fail("service_unavailable");
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(firstError(parsed.error));
  const d = parsed.data;
  const phone = buildPhone(d.country_code, d.phone_local);
  if (!/^\+[1-9][0-9]{6,14}$/.test(phone)) return fail("invalid_phone");

  const supabase = await createClient();
  const { data: available, error: availErr } = await supabase.rpc("is_tiktok_username_available", { p_username: d.tiktok_username });
  if (availErr) return fail(dbErrorKey(availErr));
  if (!available) return fail("tiktok_username_taken");

  const { locale } = await getI18n();
  const { error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      emailRedirectTo: `${env.siteUrl}/auth/callback?next=/dashboard`,
      data: {
        full_name: d.full_name, phone, tiktok_username: d.tiktok_username, terms_accepted: true,
        notify_email: d.notify_email, notify_whatsapp: d.notify_whatsapp, locale,
      },
    },
  });
  if (error) return fail(dbErrorKey(error));
  redirect(`/verify?email=${encodeURIComponent(d.email)}`);
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return fail("service_unavailable");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return fail("invalid_credentials");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/Email not confirmed/i.test(error.message)) redirect(`/verify?email=${encodeURIComponent(email)}`);
    return fail(dbErrorKey(error));
  }
  redirect(safeNext(fd.get("next")));
}

export async function verifyOtpAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return fail("service_unavailable");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const token = String(fd.get("token") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) return fail("invalid_code");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
  if (error) return fail(dbErrorKey(error) === "unexpected" ? "invalid_code" : dbErrorKey(error));
  redirect("/dashboard?welcome=1");
}

export async function resendOtpAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return fail("service_unavailable");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${env.siteUrl}/auth/callback?next=/dashboard` } });
  if (error) return fail(dbErrorKey(error));
  const { t } = await getI18n();
  return { success: t.auth.resent };
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return fail("service_unavailable");
  const email = z.string().email().safeParse(String(fd.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return fail("invalid_email");
  const supabase = await createClient();
  // same answer whether or not the email exists (no account enumeration)
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${env.siteUrl}/auth/callback?next=/reset-password` });
  const { t } = await getI18n();
  return { success: t.auth.resetSent };
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const pw = passwordSchema.safeParse(String(fd.get("password") ?? ""));
  if (!pw.success) return fail(firstError(pw.error));
  if (fd.get("password") !== fd.get("confirm")) return fail("password_mismatch");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw.data });
  if (error) return fail(dbErrorKey(error));
  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
