import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env, serverEnv } from "@/lib/env";

/**
 * Service-role client: bypasses RLS. Only for the background worker and
 * narrowly-scoped server code. Never pass its results to a client without
 * checking the caller's permissions first.
 */
export function createServiceClient() {
  const { serviceRoleKey } = serverEnv();
  if (!env.supabaseUrl || !serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return createClient(env.supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
