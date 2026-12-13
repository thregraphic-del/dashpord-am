import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { PageHeader, Section } from "@/components/ui";
import { TaskForm } from "@/components/TaskForm";
import { createTaskAction } from "@/app/actions/admin";

export default async function NewTaskPage() {
  const { supabase } = await requireAdmin("manager");
  const { t } = await getI18n();
  const { data: s } = await supabase.from("platform_settings").select("default_reward").single<{ default_reward: number }>();
  return (
    <>
      <Link href="/admin/tasks" className="text-sm font-semibold text-brand-700">← {t.admin.tasks.title}</Link>
      <div className="mt-3"><PageHeader title={t.admin.tasks.new} /></div>
      <Section><TaskForm t={t} action={createTaskAction} defaults={{ reward: Number(s?.default_reward ?? 1) }} /></Section>
    </>
  );
}
