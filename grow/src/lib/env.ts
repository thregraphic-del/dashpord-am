// Central access to environment variables. Server-only values must never be
// imported into client components.
export const env = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  phoneVerificationEnabled: process.env.NEXT_PUBLIC_PHONE_VERIFICATION_ENABLED === "true",
};

export function serverEnv() {
  return {
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    cronSecret: process.env.CRON_SECRET ?? "",
    bankKey: process.env.BANK_DATA_ENCRYPTION_KEY ?? "",
    resendKey: process.env.RESEND_API_KEY ?? "",
    emailFrom: process.env.EMAIL_FROM ?? "",
    waToken: process.env.WHATSAPP_ACCESS_TOKEN ?? "",
    waPhoneId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? "",
    waVersion: process.env.WHATSAPP_API_VERSION ?? "v21.0",
    waVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ?? "",
    waTemplates: {
      task_assigned: process.env.WHATSAPP_TEMPLATE_TASK_ASSIGNED ?? "grow_task_assigned",
      task_reminder: process.env.WHATSAPP_TEMPLATE_TASK_REMINDER ?? "grow_task_reminder",
      review_result: process.env.WHATSAPP_TEMPLATE_REVIEW_RESULT ?? "grow_review_result",
      reward_credited: process.env.WHATSAPP_TEMPLATE_REWARD ?? "grow_reward_credited",
      withdrawal_updated: process.env.WHATSAPP_TEMPLATE_WITHDRAWAL ?? "grow_withdrawal_update",
    },
  };
}

export const isSupabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);
