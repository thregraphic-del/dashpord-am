import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export type Profile = {
  id: string; member_no: string; full_name: string; email: string; phone: string; phone_verified: boolean;
  email_verified: boolean; tiktok_username: string; status: "active" | "pending_review" | "suspended";
  status_reason: string | null; locale: "ar" | "en"; created_at: string;
};
export type AdminRole = "super_admin" | "admin" | "reviewer";

export const getSession = cache(async () => {
  if (!isSupabaseConfigured()) redirect("/login");   // login page explains the missing configuration
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null, adminRole: null as AdminRole | null };
  const [{ data: profile }, { data: admin }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>(),
    supabase.from("admin_users").select("role").eq("user_id", user.id).maybeSingle<{ role: AdminRole }>(),
  ]);
  return { supabase, user, profile, adminRole: admin?.role ?? null };
});

export async function requireMember() {
  const s = await getSession();
  if (!s.user) redirect("/login");
  if (!s.user.email_confirmed_at) redirect(`/verify?email=${encodeURIComponent(s.user.email ?? "")}`);
  if (!s.profile) redirect("/login?error=profile_missing");
  return { ...s, user: s.user, profile: s.profile };
}

export async function requireAdmin(level: "reviewer" | "manager" | "super" = "reviewer") {
  const s = await requireMember();
  const ok =
    s.adminRole !== null &&
    (level === "reviewer" ||
      (level === "manager" && (s.adminRole === "admin" || s.adminRole === "super_admin")) ||
      (level === "super" && s.adminRole === "super_admin"));
  if (!ok) redirect(s.adminRole ? "/admin" : "/dashboard");
  return { ...s, adminRole: s.adminRole as AdminRole };
}

export const isManager = (r: AdminRole | null) => r === "admin" || r === "super_admin";
