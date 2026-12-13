import { z } from "zod";
import { isValidTikTok, normalizeTikTok } from "@/lib/tiktok";
import { isValidIban, normalizeIban } from "@/lib/iban";

// Error messages are i18n keys (see lib/i18n/dict.ts → errors.*)
export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\+[1-9][0-9]{6,14}$/, "invalid_phone"));

export const tiktokSchema = z
  .string()
  .trim()
  .min(1, "tiktok_required")
  .refine((v) => v.startsWith("@"), "tiktok_needs_at")
  .refine(isValidTikTok, "invalid_tiktok_username")
  .transform(normalizeTikTok);

export const passwordSchema = z
  .string()
  .min(8, "weak_password")
  .regex(/[A-Za-z]/, "weak_password")
  .regex(/[0-9]/, "weak_password");

const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "name_required").max(120, "name_required"),
  email: z.string().trim().toLowerCase().email("invalid_email"),
  country_code: z.string().regex(/^\+[1-9][0-9]{0,3}$/, "invalid_phone"),
  phone_local: z.string().trim().regex(/^[0-9\s-]{5,15}$/, "invalid_phone"),
  password: passwordSchema,
  tiktok_username: tiktokSchema,
  terms: checkbox.refine((v) => v, "terms_required"),
  notify_email: checkbox,
  notify_whatsapp: checkbox,
});

export function buildPhone(countryCode: string, local: string): string {
  const digits = local.replace(/[^0-9]/g, "").replace(/^0+/, "");
  return `${countryCode}${digits}`;
}

const rating = z.coerce.number().int().min(1, "rating_required").max(5, "rating_required");

export const submissionSchema = z.object({
  assignment_id: z.string().uuid(),
  watched_fully: z.enum(["yes", "no"], { message: "answer_required" }).transform((v) => v === "yes"),
  clarity: rating,
  enjoyment: rating,
  overall: rating,
  liked_most: z.string().trim().min(10, "answer_too_short").max(2000),
  improvement: z.string().trim().min(10, "answer_too_short").max(2000),
  notes: z.string().trim().max(2000).optional().default(""),
  honesty: checkbox.refine((v) => v, "honesty_required"),
});

export const withdrawalSchema = z.object({
  amount: z.coerce.number().positive("invalid_amount").multipleOf(0.01, "invalid_amount"),
  bank_name: z.string().trim().min(2, "bank_required").max(120),
  account_holder: z.string().trim().min(2, "holder_required").max(120),
  iban: z.string().transform(normalizeIban).refine(isValidIban, "invalid_iban"),
});

export const taskSchema = z
  .object({
    title: z.string().trim().min(3, "title_required").max(200),
    description: z.string().trim().max(5000).default(""),
    content_url: z.string().trim().url("invalid_url").refine((u) => u.startsWith("https://"), "invalid_url"),
    thumbnail_url: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^https:\/\//.test(v), "invalid_url"),
    campaign_name: z.string().trim().max(200).default(""),
    reward_amount: z.coerce.number().positive("invalid_amount"),
    target_members: z.coerce.number().int().positive("invalid_number"),
    required_submissions: z.coerce.number().int().positive("invalid_number"),
    budget: z
      .union([z.literal(""), z.coerce.number().positive("invalid_amount")])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    starts_at: z.string().min(1, "date_required"),
    ends_at: z.string().optional().transform((v) => (v ? v : null)),
    batch_size: z
      .union([z.literal(""), z.coerce.number().int().min(1).max(5000)])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    batch_interval_minutes: z
      .union([z.literal(""), z.coerce.number().int().min(1).max(1440)])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
  })
  .refine((d) => !d.ends_at || new Date(d.ends_at) > new Date(d.starts_at), {
    message: "end_before_start",
    path: ["ends_at"],
  });

/** first issue as an i18n key */
export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "invalid_input";
}
