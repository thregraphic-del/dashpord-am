export type TaskRow = {
  id: string; title: string; description: string; content_url: string; thumbnail_url: string | null;
  campaign_name: string; reward_amount: number; target_members: number; required_submissions: number;
  budget: number | null; starts_at: string; ends_at: string | null; status: string; distribution_status: string;
  batch_size: number | null; batch_interval_minutes: number | null; next_batch_at: string | null;
  distribution_error: string | null; distribution_failures: number; assigned_count: number; submitted_count: number;
  accepted_count: number; rejected_count: number; created_at: string;
};
export type SubmissionRow = {
  id: string; assignment_id: string; task_id: string; user_id: string; watched_fully: boolean; clarity_rating: number;
  enjoyment_rating: number; liked_most: string; improvement: string; overall_rating: number; notes: string | null;
  status: "pending" | "accepted" | "rejected"; reward_amount: number; reward_status: string; review_reason: string | null;
  reviewed_at: string | null; credited_at: string | null; created_at: string;
};
export type AssignmentRow = {
  id: string; task_id: string; user_id: string; status: string; assigned_at: string; opened_at: string | null;
  content_opened_at: string | null; submitted_at: string | null;
  tasks: Pick<TaskRow, "id" | "title" | "campaign_name" | "reward_amount" | "ends_at" | "starts_at" | "thumbnail_url" | "status" | "description" | "content_url"> | null;
  task_submissions: Pick<SubmissionRow, "id" | "status" | "reward_status" | "review_reason" | "created_at"> | null;
};
export type WalletRow = {
  user_id: string; pending_balance: number; available_balance: number; held_balance: number;
  total_earned: number; total_withdrawn: number;
};
export type TxRow = {
  id: number; type: string; amount: number; delta_pending: number; delta_available: number; delta_held: number;
  available_after: number; pending_after: number; description: string | null; created_at: string;
};
export type WithdrawalRow = {
  id: string; user_id: string; amount: number; bank_name: string; account_holder: string; iban_last4: string;
  status: string; rejection_reason: string | null; payment_reference: string | null; admin_note: string | null;
  created_at: string; reviewed_at: string | null; paid_at: string | null;
};

/** An assignment the member can still act on. */
export function isOpenAssignment(a: AssignmentRow, now = Date.now()): boolean {
  const t = a.tasks;
  if (!t || !["assigned", "opened"].includes(a.status)) return false;
  if (!["active", "completed"].includes(t.status)) return false;
  return !t.ends_at || new Date(t.ends_at).getTime() > now;
}

export const ASSIGNMENT_SELECT =
  "id, task_id, user_id, status, assigned_at, opened_at, content_opened_at, submitted_at, " +
  "tasks(id, title, campaign_name, reward_amount, ends_at, starts_at, thumbnail_url, status, description, content_url), " +
  "task_submissions(id, status, reward_status, review_reason, created_at)";

/** Explicit list: the encrypted IBAN column is not selectable through the API. */
export const WITHDRAWAL_COLUMNS =
  "id, user_id, amount, bank_name, account_holder, iban_last4, status, rejection_reason, payment_reference, admin_note, reviewed_at, paid_at, created_at";
