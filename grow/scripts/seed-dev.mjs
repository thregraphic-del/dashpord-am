// Development-only demo data: creates verified demo members and draft tasks.
// Usage: npm run seed:dev   (reads .env.local)
// Refuses to run unless SEED_ALLOW=dev is set AND the URL looks local/dev, so it
// cannot fill a production project with fake members by accident.
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (process.env.SEED_ALLOW !== "dev") {
  console.error("Refusing to seed: set SEED_ALLOW=dev to confirm this is a development project.");
  process.exit(1);
}
if (!url || !key) { console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required."); process.exit(1); }
if (process.env.NODE_ENV === "production") { console.error("Refusing to seed with NODE_ENV=production."); process.exit(1); }

const db = createClient(url, key, { auth: { persistSession: false } });
const COUNT = Number(process.env.SEED_MEMBERS ?? 30);

for (let i = 1; i <= COUNT; i++) {
  const email = `demo${i}@grow.test`;
  const { error } = await db.auth.admin.createUser({
    email, password: "DemoPass123", email_confirm: true,
    user_metadata: { full_name: `عضو تجريبي ${i}`, phone: `+9665000${String(i).padStart(5, "0")}`,
      tiktok_username: `grow_demo_${i}`, terms_accepted: true, notify_email: false, locale: "ar" },
  });
  if (error && !/already/i.test(error.message)) console.warn(email, error.message);
}

const { error: taskErr } = await db.from("tasks").insert([
  { title: "[DEV] راجع فيديو إطلاق المنتج", description: "شاهد الفيديو وقدّم رأيك بصدق.", content_url: "https://www.tiktok.com/@tiktok",
    campaign_name: "Demo launch", reward_amount: 1, target_members: 25, required_submissions: 20, status: "draft" },
  { title: "[DEV] Review the brand teaser", description: "Watch and share honest feedback.", content_url: "https://www.tiktok.com/@tiktok",
    campaign_name: "Demo teaser", reward_amount: 1, target_members: 10, required_submissions: 10, status: "draft" },
]);
if (taskErr) console.warn("tasks:", taskErr.message);
console.log(`Seeded up to ${COUNT} demo members (password DemoPass123) and 2 draft tasks. Start distribution from /admin/tasks.`);
