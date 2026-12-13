import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Records that the member opened the content through GROW, then sends them to it.
// This proves only that the link was opened — not that the video was watched.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));

  const { data } = await supabase.from("task_assignments").select("id, tasks(content_url)")
    .eq("id", id).eq("user_id", user.id).maybeSingle<{ id: string; tasks: { content_url: string } | null }>();
  const url = data?.tasks?.content_url;
  if (!url || !url.startsWith("https://")) return NextResponse.redirect(new URL("/tasks", req.url));

  await supabase.rpc("open_assignment", { p_assignment_id: id, p_content_opened: true });
  return NextResponse.redirect(url);
}
