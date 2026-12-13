import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidTikTok } from "@/lib/tiktok";
import { isSupabaseConfigured } from "@/lib/env";

// Registration helper: answers only "valid?" and "available?" for one username.
export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u") ?? "";
  if (!isValidTikTok(u)) return NextResponse.json({ valid: false, available: false });
  if (!isSupabaseConfigured()) return NextResponse.json({ valid: true, available: null });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_tiktok_username_available", { p_username: u });
  if (error) return NextResponse.json({ valid: true, available: null }, { status: 503 });
  return NextResponse.json({ valid: true, available: Boolean(data) }, { headers: { "Cache-Control": "no-store" } });
}
