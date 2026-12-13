import { describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";

vi.mock("server-only", () => ({}));

import { isValidTikTok, normalizeTikTok, tiktokProfileUrl } from "@/lib/tiktok";
import { isValidIban, normalizeIban } from "@/lib/iban";
import { registerSchema, submissionSchema, withdrawalSchema, buildPhone, firstError, taskSchema } from "@/lib/validation";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { notificationText, renderEmail, whatsappTemplate, notificationPath } from "@/lib/notify/templates";
import { dbErrorKey } from "@/lib/errors";
import { dictionaries } from "@/lib/i18n/dict";
import { fromLocalInput, toLocalInput } from "@/lib/format";

describe("TikTok username", () => {
  it("normalizes and validates like the database", () => {
    expect(normalizeTikTok("  @Member_A ")).toBe("member_a");
    expect(isValidTikTok("@grow.sa")).toBe(true);
    expect(isValidTikTok("@a")).toBe(false);              // too short
    expect(isValidTikTok("@ends.")).toBe(false);          // trailing dot
    expect(isValidTikTok("@two..dots")).toBe(false);
    expect(isValidTikTok("@has space")).toBe(false);
    expect(isValidTikTok("@" + "x".repeat(25))).toBe(false);
    expect(tiktokProfileUrl("@Grow_SA")).toBe("https://www.tiktok.com/@grow_sa");
  });
});

describe("IBAN", () => {
  it("accepts valid Saudi and foreign IBANs", () => {
    expect(isValidIban("SA03 8000 0000 6080 1016 7519")).toBe(true);
    expect(isValidIban("GB82WEST12345698765432")).toBe(true);
    expect(normalizeIban("sa03 8000")).toBe("SA038000");
  });
  it("rejects bad checksum or length", () => {
    expect(isValidIban("SA0380000000608010167518")).toBe(false);
    expect(isValidIban("SA03800000006080101675")).toBe(false);
  });
});

describe("registration schema", () => {
  const base = {
    full_name: "Sara Ali", email: "Sara@Example.com", country_code: "+966", phone_local: "050 123 4567",
    password: "secret123", tiktok_username: "@Sara.Reviews", terms: "on", notify_email: "on",
  };
  it("requires the TikTok username with @", () => {
    expect(firstError(registerSchema.safeParse({ ...base, tiktok_username: "" }).error!)).toBe("tiktok_required");
    expect(firstError(registerSchema.safeParse({ ...base, tiktok_username: "sara" }).error!)).toBe("tiktok_needs_at");
    expect(firstError(registerSchema.safeParse({ ...base, tiktok_username: "@bad name" }).error!)).toBe("invalid_tiktok_username");
  });
  it("requires terms and a strong password", () => {
    expect(firstError(registerSchema.safeParse({ ...base, terms: undefined }).error!)).toBe("terms_required");
    expect(firstError(registerSchema.safeParse({ ...base, password: "short" }).error!)).toBe("weak_password");
  });
  it("normalizes valid input", () => {
    const r = registerSchema.parse(base);
    expect(r.tiktok_username).toBe("sara.reviews");
    expect(r.email).toBe("sara@example.com");
    expect(r.notify_whatsapp).toBe(false);
    expect(buildPhone(r.country_code, r.phone_local)).toBe("+966501234567");
  });
});

describe("submission & withdrawal schemas", () => {
  it("demands real answers and honesty confirmation", () => {
    const ok = { assignment_id: "6f1c6a4e-0d0f-4c1e-9d55-1f9a5d0f2a10", watched_fully: "yes", clarity: "4", enjoyment: "5", overall: "4",
      liked_most: "The intro was very clear", improvement: "Shorter ending please", honesty: "on" };
    expect(submissionSchema.parse(ok).watched_fully).toBe(true);
    expect(firstError(submissionSchema.safeParse({ ...ok, liked_most: "nice" }).error!)).toBe("answer_too_short");
    expect(firstError(submissionSchema.safeParse({ ...ok, honesty: undefined }).error!)).toBe("honesty_required");
    expect(submissionSchema.safeParse({ ...ok, overall: "6" }).success).toBe(false);
  });
  it("validates withdrawal IBAN", () => {
    expect(withdrawalSchema.safeParse({ amount: "10", bank_name: "SNB", account_holder: "Sara", iban: "SA0380000000608010167519" }).success).toBe(true);
    expect(firstError(withdrawalSchema.safeParse({ amount: "10", bank_name: "SNB", account_holder: "Sara", iban: "SA00" }).error!)).toBe("invalid_iban");
  });
  it("validates task dates", () => {
    const r = taskSchema.safeParse({ title: "Task", content_url: "https://x.io/v", reward_amount: "1", target_members: "10",
      required_submissions: "10", starts_at: "2026-12-14T10:00", ends_at: "2026-12-13T10:00" });
    expect(firstError(r.error!)).toBe("end_before_start");
  });
});

describe("bank data encryption", () => {
  it("round-trips and detects tampering", () => {
    const key = randomBytes(32);
    const enc = encryptSecret("SA0380000000608010167519", key);
    expect(enc.startsWith("v1:")).toBe(true);
    expect(enc).not.toContain("SA03");
    expect(decryptSecret(enc, key)).toBe("SA0380000000608010167519");
    const parts = enc.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decryptSecret(parts.join(":"), key)).toThrow();
    expect(() => decryptSecret(enc, randomBytes(32))).toThrow();
  });
});

describe("notifications", () => {
  it("renders localized texts", () => {
    expect(notificationText("reward_credited", { amount: 1 }, "en")).toContain("SAR 1.00");
    expect(notificationText("withdrawal_updated", { amount: 10, status: "paid" }, "ar")).toContain("مدفوع");
    expect(notificationPath("task_assigned", { assignment_id: "abc" })).toBe("/tasks/abc");
  });
  it("escapes HTML in emails and sets direction", () => {
    const m = renderEmail({ event: "task_assigned", payload: { task_title: "<script>x</script>", assignment_id: "a1" }, locale: "ar", name: "Sara", siteUrl: "https://grow.example" });
    expect(m.html).not.toContain("<script>x");
    expect(m.html).toContain('dir="rtl"');
    expect(m.html).toContain("https://grow.example/tasks/a1");
  });
  it("maps events to WhatsApp templates; welcome is email-only", () => {
    const names = { task_assigned: "a", task_reminder: "b", review_result: "c", reward_credited: "d", withdrawal_updated: "e" };
    expect(whatsappTemplate({ event: "task_assigned", payload: { task_title: "T", assignment_id: "x" }, locale: "en", name: "S", siteUrl: "https://g.io", names })).toEqual({ name: "a", params: ["S", "T", "https://g.io/tasks/x"] });
    expect(whatsappTemplate({ event: "welcome", payload: {}, locale: "en", name: "S", siteUrl: "https://g.io", names })).toBeNull();
  });
});

describe("i18n & helpers", () => {
  it("has every Arabic key in English and vice versa", () => {
    const keys = (o: unknown, p = ""): string[] =>
      o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}${k}.`)) : [p];
    expect(keys(dictionaries.en).sort()).toEqual(keys(dictionaries.ar).sort());
  });
  it("maps database errors to i18n keys", () => {
    expect(dbErrorKey({ message: "tiktok_username_taken" })).toBe("tiktok_username_taken");
    expect(dbErrorKey({ message: "Invalid login credentials" })).toBe("invalid_credentials");
    for (const k of ["tiktok_username_taken", "insufficient_balance", "already_submitted"]) expect(dictionaries.ar.errors).toHaveProperty(k);
  });
  it("converts Riyadh local time both ways", () => {
    expect(fromLocalInput("2026-12-13T12:00")).toBe("2026-12-13T09:00:00.000Z");
    expect(toLocalInput("2026-12-13T09:00:00.000Z")).toBe("2026-12-13T12:00");
  });
});
