import type { Dict } from "@/lib/i18n/dict";
import type { TaskRow } from "@/lib/types";
import { toLocalInput } from "@/lib/format";
import { ActionForm, SubmitButton, type FormState } from "@/components/forms";

export function TaskForm({ t, task, defaults, action, rewardLocked = false }: {
  t: Dict; task?: TaskRow; defaults: { reward: number }; rewardLocked?: boolean;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
}) {
  const T = t.admin.tasks;
  const F = ({ name, label, children, hint, span = false }: { name: string; label: string; children: React.ReactNode; hint?: string; span?: boolean }) => (
    <div className={span ? "sm:col-span-2" : ""}><label className="label" htmlFor={name}>{label}</label>{children}{hint && <p className="hint">{hint}</p>}</div>
  );
  return (
    <ActionForm action={action} className="grid gap-4 sm:grid-cols-2">
      {task && <input type="hidden" name="id" value={task.id} />}
      <F name="title" label={T.name} span><input className="input" id="title" name="title" required maxLength={200} defaultValue={task?.title} /></F>
      <F name="description" label={T.description} span><textarea className="input min-h-24" id="description" name="description" maxLength={5000} defaultValue={task?.description} /></F>
      <F name="content_url" label={T.contentUrl} span><input className="input ltr" id="content_url" name="content_url" type="url" required placeholder="https://www.tiktok.com/@brand/video/…" defaultValue={task?.content_url} /></F>
      <F name="thumbnail_url" label={T.thumbnail}><input className="input ltr" id="thumbnail_url" name="thumbnail_url" type="url" placeholder="https://…" defaultValue={task?.thumbnail_url ?? ""} /></F>
      <F name="campaign_name" label={T.campaign}><input className="input" id="campaign_name" name="campaign_name" maxLength={200} defaultValue={task?.campaign_name} /></F>
      <F name="reward_amount" label={T.reward} hint={rewardLocked ? T.lockedFields : undefined}>
        <input className="input ltr" id="reward_amount" name="reward_amount" type="number" step="0.01" min="0.01" required
          defaultValue={task?.reward_amount ?? defaults.reward} readOnly={rewardLocked} />
      </F>
      <F name="budget" label={T.budget}><input className="input ltr" id="budget" name="budget" type="number" step="0.01" min="0.01" defaultValue={task?.budget ?? ""} /></F>
      <F name="target_members" label={T.target}><input className="input ltr" id="target_members" name="target_members" type="number" min="1" required defaultValue={task?.target_members ?? 100} /></F>
      <F name="required_submissions" label={T.required}><input className="input ltr" id="required_submissions" name="required_submissions" type="number" min="1" required defaultValue={task?.required_submissions ?? 100} /></F>
      <F name="starts_at" label={T.startsAt}><input className="input ltr" id="starts_at" name="starts_at" type="datetime-local" required defaultValue={toLocalInput(task?.starts_at ?? new Date())} /></F>
      <F name="ends_at" label={T.endsAt}><input className="input ltr" id="ends_at" name="ends_at" type="datetime-local" defaultValue={toLocalInput(task?.ends_at)} /></F>
      <F name="batch_size" label={T.batchSize} hint={T.defaultsHint}><input className="input ltr" id="batch_size" name="batch_size" type="number" min="1" max="5000" defaultValue={task?.batch_size ?? ""} /></F>
      <F name="batch_interval_minutes" label={T.interval} hint={T.defaultsHint}><input className="input ltr" id="batch_interval_minutes" name="batch_interval_minutes" type="number" min="1" max="1440" defaultValue={task?.batch_interval_minutes ?? ""} /></F>
      <div className="sm:col-span-2"><SubmitButton>{t.common.save}</SubmitButton></div>
    </ActionForm>
  );
}
