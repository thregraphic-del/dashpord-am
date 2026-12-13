// Map database / auth errors to i18n keys under errors.*
const KNOWN = [
  "invalid_tiktok_username", "tiktok_username_taken", "terms_not_accepted", "account_not_active",
  "assignment_not_found", "already_submitted", "assignment_closed", "task_not_open", "task_not_started",
  "task_ended", "below_minimum_withdrawal", "insufficient_balance", "withdrawal_already_open",
  "invalid_amount", "forbidden", "already_reviewed", "cannot_review_own_submission", "reason_required",
  "invalid_transition", "same_username", "request_not_pending", "reward_not_creditable",
  "task_not_startable", "pause_distribution_first", "member_not_found", "submission_not_found",
];

export function dbErrorKey(err: { message?: string; code?: string } | null | undefined): string {
  if (!err) return "unexpected";
  const msg = err.message ?? "";
  const hit = KNOWN.find((k) => msg.includes(k));
  if (hit) return hit;
  if (/check constraint|violates/.test(msg)) return "invalid_input";
  if (/Invalid login credentials/i.test(msg)) return "invalid_credentials";
  if (/Email not confirmed/i.test(msg)) return "email_not_confirmed";
  if (/already registered|already been registered/i.test(msg)) return "email_taken";
  if (/rate limit|too many/i.test(msg)) return "rate_limited";
  if (/Token has expired|invalid.*otp|otp.*invalid/i.test(msg)) return "invalid_code";
  if (/Database error saving new user/i.test(msg)) return "signup_failed";
  return "unexpected";
}
