"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { dbErrorKey } from "@/lib/errors";
import { decryptSecret } from "@/lib/crypto";
import { fromLocalInput } from "@/lib/format";
import { firstError, taskSchema } from "@/lib/validation";
import type { FormState } from "@/components/forms";

async function msg(kind: "error" | "success", key: string): Promise<FormState> {
  const { t } = await getI18n();
  if (kind === "success") return { success: key };
  const errs = t.errors as Record<string, string>;
  return { error: errs[key] ?? errs.unexpected };
}
const fail = (key: string) => msg("error", key);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

// ---------------------------------------------------------------- reviews
export async function reviewSubmissionAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("reviewer");
  const decision = str(fd, "decision") === "accepted" ? "accepted" : "rejected";
  const reason = str(fd, "reason");
  if (decision === "rejected" && reason.length < 3) return fail("reason_required");
  const { error } = await supabase.rpc("admin_review_submission", {
    p_submission_id: str(fd, "submission_id"), p_decision: decision, p_reason: reason || null,
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/admin/reviews");
  const { t } = await getI18n();
  return msg("success", t.status.submission[decision]);
}

export async function creditRewardAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const { error } = await supabase.rpc("admin_credit_reward", { p_submission_id: str(fd, "submission_id") });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/admin/reviews");
  const { t } = await getI18n();
  return msg("success", t.status.reward.credited);
}

// ---------------------------------------------------------------- members
export async function setMemberStatusAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const status = z.enum(["active", "pending_review", "suspended"]).safeParse(str(fd, "status"));
  if (!status.success) return fail("invalid_input");
  const { error } = await supabase.rpc("admin_set_member_status", {
    p_member_id: str(fd, "member_id"), p_status: status.data, p_reason: str(fd, "reason") || null,
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath(`/admin/members/${str(fd, "member_id")}`);
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

export async function addMemberNoteAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("reviewer");
  const note = str(fd, "note");
  if (!note) return fail("invalid_input");
  const { error } = await supabase.rpc("admin_add_member_note", { p_member_id: str(fd, "member_id"), p_note: note });
  if (error) return fail(dbErrorKey(error));
  revalidatePath(`/admin/members/${str(fd, "member_id")}`);
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

export async function reviewTiktokChangeAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const { error } = await supabase.rpc("admin_review_tiktok_change", {
    p_request_id: str(fd, "request_id"), p_approve: str(fd, "approve") === "true", p_reason: str(fd, "reason") || null,
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/admin/members", "layout");
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

export async function setTiktokAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const { error } = await supabase.rpc("admin_set_tiktok_username", {
    p_member_id: str(fd, "member_id"), p_username: str(fd, "tiktok_username"), p_reason: str(fd, "reason"),
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath(`/admin/members/${str(fd, "member_id")}`);
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

export async function walletAdjustmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("super");
  const amount = Number(str(fd, "amount"));
  if (!(amount > 0)) return fail("invalid_amount");
  const { error } = await supabase.rpc("admin_wallet_adjustment", {
    p_member_id: str(fd, "member_id"), p_amount: amount, p_credit: str(fd, "direction") === "credit", p_reason: str(fd, "reason"),
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath(`/admin/members/${str(fd, "member_id")}`);
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

// ---------------------------------------------------------------- tasks
function taskPayload(fd: FormData) {
  const parsed = taskSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) } as const;
  const d = parsed.data;
  return {
    data: {
      title: d.title, description: d.description, content_url: d.content_url, thumbnail_url: d.thumbnail_url,
      campaign_name: d.campaign_name, reward_amount: d.reward_amount, target_members: d.target_members,
      required_submissions: d.required_submissions, budget: d.budget,
      starts_at: fromLocalInput(d.starts_at), ends_at: fromLocalInput(d.ends_at),
      batch_size: d.batch_size, batch_interval_minutes: d.batch_interval_minutes,
    },
  } as const;
}

export async function createTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin("manager");
  const p = taskPayload(fd);
  if ("error" in p) return fail(p.error!);
  const { data, error } = await supabase.from("tasks").insert({ ...p.data, created_by: user.id, status: "draft" }).select("id").single();
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/admin/tasks");
  redirect(`/admin/tasks/${data.id}?created=1`);
}

export async function updateTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const id = str(fd, "id");
  const p = taskPayload(fd);
  if ("error" in p) return fail(p.error!);
  const { error } = await supabase.from("tasks").update(p.data).eq("id", id);
  if (error) return fail(/reward_locked/.test(error.message) ? "invalid_transition" : dbErrorKey(error));
  revalidatePath(`/admin/tasks/${id}`);
  const { t } = await getI18n();
  return msg("success", t.admin.tasks.updated);
}

export async function distributionAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const id = str(fd, "task_id");
  const action = z.enum(["start", "pause", "resume", "pause_task", "cancel", "archive"]).safeParse(str(fd, "action"));
  if (!action.success) return fail("invalid_input");
  const { error } = await supabase.rpc("admin_set_distribution", { p_task_id: id, p_action: action.data });
  if (error) return fail(dbErrorKey(error));
  revalidatePath(`/admin/tasks/${id}`);
  revalidatePath("/admin/tasks");
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

export async function deleteDraftTaskAction(fd: FormData) {
  const { supabase } = await requireAdmin("manager");
  await supabase.from("tasks").delete().eq("id", str(fd, "task_id")).eq("status", "draft");
  revalidatePath("/admin/tasks");
  redirect("/admin/tasks");
}

// ---------------------------------------------------------------- withdrawals
export async function updateWithdrawalAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const status = z.enum(["under_review", "approved", "rejected", "paid"]).safeParse(str(fd, "status"));
  if (!status.success) return fail("invalid_input");
  if (status.data === "rejected" && str(fd, "reason").length < 3) return fail("reason_required");
  if (status.data === "paid" && str(fd, "reference").length < 3) return fail("reason_required");
  const { error } = await supabase.rpc("admin_update_withdrawal", {
    p_withdrawal_id: str(fd, "withdrawal_id"), p_status: status.data,
    p_reason: str(fd, "reason") || null, p_reference: str(fd, "reference") || null, p_note: str(fd, "note") || null,
  });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/admin/withdrawals");
  const { t } = await getI18n();
  return msg("success", t.status.withdrawal[status.data]);
}

/** Decrypts an IBAN for a finance manager. The DB records every reveal in audit_logs. */
export async function revealIbanAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin("manager");
  const { data, error } = await supabase.rpc("admin_reveal_bank_details", { p_withdrawal_id: str(fd, "withdrawal_id") });
  if (error || !data) return fail(dbErrorKey(error));
  try {
    const iban = decryptSecret(String(data));
    return { success: iban.replace(/(.{4})/g, "$1 ").trim() };
  } catch {
    return fail("service_unavailable");
  }
}

// ---------------------------------------------------------------- settings
const settingsSchema = z.object({
  batch_size: z.coerce.number().int().min(1).max(5000),
  batch_interval_minutes: z.coerce.number().int().min(1).max(1440),
  max_batch_retries: z.coerce.number().int().min(0).max(20),
  default_reward: z.coerce.number().positive(),
  min_withdrawal: z.coerce.number().positive(),
  new_member_status: z.enum(["active", "pending_review"]),
  reminder_after_hours: z.coerce.number().int().min(1).max(720),
  notification_max_attempts: z.coerce.number().int().min(1).max(20),
});

export async function updateSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin("manager");
  const parsed = settingsSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail("invalid_input");
  const flags = ["auto_credit_on_approval", "require_tiktok_change_review", "email_notifications_enabled", "whatsapp_notifications_enabled"];
  const { error } = await supabase.from("platform_settings").update({
    ...parsed.data, ...Object.fromEntries(flags.map((f) => [f, fd.get(f) === "on"])),
    updated_at: new Date().toISOString(), updated_by: user.id,
  }).eq("id", true);
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/admin/settings");
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

export async function addAdminAction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin("super");
  const role = z.enum(["super_admin", "admin", "reviewer"]).safeParse(str(fd, "role"));
  if (!role.success) return fail("invalid_input");
  const { data: member } = await supabase.from("profiles").select("id").ilike("email", str(fd, "email")).maybeSingle();
  if (!member) return fail("member_not_found");
  const { error } = await supabase.from("admin_users").upsert({ user_id: member.id, role: role.data, created_by: user.id });
  if (error) return fail(dbErrorKey(error));
  revalidatePath("/admin/settings");
  const { t } = await getI18n();
  return msg("success", t.common.saved);
}

export async function removeAdminAction(fd: FormData) {
  const { supabase, user } = await requireAdmin("super");
  const id = str(fd, "user_id");
  if (id !== user.id) await supabase.from("admin_users").delete().eq("user_id", id);   // never lock yourself out
  revalidatePath("/admin/settings");
}
