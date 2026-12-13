import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { ActionForm, SubmitButton } from "@/components/forms";
import { RatingInput } from "@/components/RatingInput";
import { Notice } from "@/components/ui";
import { submitReviewAction } from "@/app/actions/member";
import { ASSIGNMENT_SELECT, isOpenAssignment, type AssignmentRow } from "@/lib/types";

export const metadata = { title: "إرسال التقييم · Submit review" };

export default async function SubmitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireMember();
  const { t } = await getI18n();
  const { data: a } = await supabase.from("task_assignments").select(ASSIGNMENT_SELECT)
    .eq("id", id).eq("user_id", profile.id).maybeSingle<AssignmentRow>();
  if (!a || !a.tasks) notFound();
  if (a.task_submissions || !isOpenAssignment(a) || profile.status !== "active") redirect(`/tasks/${a.id}`);
  const s = t.submit;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href={`/tasks/${a.id}`} className="text-sm font-semibold text-brand-700">← {a.tasks.title}</Link>
      <div className="card p-5 sm:p-7">
        <h1 className="text-xl font-extrabold text-brand-950">{s.title}</h1>
        <p className="mt-1 text-sm text-slate-500">{a.tasks.title}</p>
        <div className="mt-4"><Notice tone="info">{t.tasks.honesty}</Notice></div>

        <ActionForm action={submitReviewAction} className="mt-6 space-y-6">
          <input type="hidden" name="assignment_id" value={a.id} />
          <fieldset>
            <legend className="label">{s.watchedFully}</legend>
            <div className="flex gap-3">
              {(["yes", "no"] as const).map((v) => (
                <label key={v} className="cursor-pointer">
                  <input type="radio" name="watched_fully" value={v} required className="peer sr-only" />
                  <span className="btn border border-slate-300 bg-white px-6 peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white">
                    {v === "yes" ? t.common.yes : t.common.no}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <RatingInput name="clarity" label={s.clarity} low={s.scaleLow} high={s.scaleHigh} />
          <RatingInput name="enjoyment" label={s.enjoyment} low={s.scaleLow} high={s.scaleHigh} />
          <div>
            <label className="label" htmlFor="liked_most">{s.likedMost}</label>
            <textarea className="input min-h-24" id="liked_most" name="liked_most" required minLength={10} maxLength={2000} />
            <p className="hint">{s.minChars}</p>
          </div>
          <div>
            <label className="label" htmlFor="improvement">{s.improvement}</label>
            <textarea className="input min-h-24" id="improvement" name="improvement" required minLength={10} maxLength={2000} />
            <p className="hint">{s.minChars}</p>
          </div>
          <RatingInput name="overall" label={s.overall} low={s.scaleLow} high={s.scaleHigh} />
          <div>
            <label className="label" htmlFor="notes">{s.notes}</label>
            <textarea className="input min-h-20" id="notes" name="notes" maxLength={2000} />
          </div>
          <label className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <input type="checkbox" name="honesty" required className="mt-0.5 size-4 accent-brand-600" />
            {s.honestyCheck}
          </label>
          <SubmitButton className="btn-primary w-full py-3">{s.send}</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
