-- =============================================================================
-- GROW — Join. Complete. Earn.
-- Core schema: members, tasks, submissions, wallets, withdrawals, notifications,
-- gradual distribution queue, admin and audit.
--
-- Money rules enforced here (not in the browser):
--   * balances change ONLY through SECURITY DEFINER functions in this file;
--   * wallet_transactions is append-only (no UPDATE / DELETE);
--   * a submission can produce at most one pending entry and one credit entry
--     (unique index on (type, reference_id)), so a reward is never paid twice.
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.account_status      as enum ('active', 'pending_review', 'suspended');
create type public.admin_role          as enum ('super_admin', 'admin', 'reviewer');
create type public.task_status         as enum ('draft', 'active', 'paused', 'completed', 'cancelled', 'archived');
create type public.distribution_status as enum ('idle', 'running', 'paused', 'completed', 'cancelled', 'failed');
create type public.assignment_status   as enum ('assigned', 'opened', 'submitted', 'expired', 'cancelled');
create type public.submission_status   as enum ('pending', 'accepted', 'rejected');
create type public.reward_status       as enum ('pending', 'accepted', 'credited', 'rejected');
create type public.withdrawal_status   as enum ('new', 'under_review', 'approved', 'rejected', 'paid');
create type public.batch_status        as enum ('running', 'completed', 'failed');
create type public.request_status      as enum ('pending', 'approved', 'rejected');
create type public.notification_channel as enum ('in_app', 'email', 'whatsapp');
create type public.notification_status as enum ('pending', 'processing', 'sent', 'failed', 'skipped');
create type public.notification_event  as enum (
  'welcome', 'task_assigned', 'task_reminder', 'submission_accepted',
  'submission_rejected', 'reward_credited', 'withdrawal_updated', 'account_status_changed'
);
create type public.wallet_tx_type as enum (
  'reward_pending',      -- +pending   : submission received, awaiting review
  'reward_rejected',     -- -pending   : submission rejected
  'reward_credited',     -- -pending +available : reward moved to available balance
  'withdrawal_hold',     -- -available +held    : withdrawal requested
  'withdrawal_released', -- -held +available    : withdrawal rejected, money returned
  'withdrawal_paid',     -- -held               : admin confirmed payout with reference
  'adjustment_credit',   -- +available (super admin, reason required)
  'adjustment_debit'     -- -available (super admin, reason required)
);

-- ---------------------------------------------------------------------------
-- Platform settings (single row)
-- ---------------------------------------------------------------------------
create table public.platform_settings (
  id                         boolean primary key default true check (id),
  batch_size                 integer      not null default 100  check (batch_size between 1 and 5000),
  batch_interval_minutes     integer      not null default 5    check (batch_interval_minutes between 1 and 1440),
  default_reward             numeric(12,2) not null default 1.00 check (default_reward > 0),
  min_withdrawal             numeric(12,2) not null default 10.00 check (min_withdrawal > 0),
  currency                   text         not null default 'SAR',
  new_member_status          public.account_status not null default 'active',
  auto_credit_on_approval    boolean      not null default true,
  require_tiktok_change_review boolean    not null default true,
  reminder_after_hours       integer      not null default 24 check (reminder_after_hours between 1 and 720),
  max_batch_retries          integer      not null default 3  check (max_batch_retries between 0 and 20),
  notification_max_attempts  integer      not null default 5  check (notification_max_attempts between 1 and 20),
  email_notifications_enabled    boolean  not null default true,
  whatsapp_notifications_enabled boolean  not null default false,
  updated_at                 timestamptz  not null default now(),
  updated_by                 uuid
);
insert into public.platform_settings (id) values (true);

create or replace function public.get_settings()
returns public.platform_settings
language sql stable security definer set search_path = public, pg_temp
as $$ select * from public.platform_settings where id $$;

-- ---------------------------------------------------------------------------
-- Members
-- ---------------------------------------------------------------------------
create sequence public.member_no_seq start 1001;

-- TikTok username: stored lower-case, without the leading "@".
-- 2–24 chars, letters/digits/underscore/period, cannot end with a period.
create or replace function public.normalize_tiktok_username(raw text)
returns text language sql immutable
as $$ select lower(regexp_replace(btrim(coalesce(raw, '')), '^@', '')) $$;

create or replace function public.is_valid_tiktok_username(raw text)
returns boolean language sql immutable
as $$ select public.normalize_tiktok_username(raw) ~ '^[a-z0-9_.]{1,23}[a-z0-9_]$'
             and public.normalize_tiktok_username(raw) !~ '\.\.' $$;

create table public.profiles (
  id                      uuid primary key references auth.users (id) on delete cascade,
  member_no               text not null unique
                          default ('GRW-' || lpad(nextval('public.member_no_seq')::text, 6, '0')),
  full_name               text not null check (char_length(btrim(full_name)) between 2 and 120),
  email                   text not null,
  phone                   text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  phone_verified          boolean not null default false,
  email_verified          boolean not null default false,
  tiktok_username         text not null check (public.is_valid_tiktok_username(tiktok_username)
                                               and tiktok_username = public.normalize_tiktok_username(tiktok_username)),
  status                  public.account_status not null default 'active',
  status_reason           text,
  locale                  text not null default 'ar' check (locale in ('ar', 'en')),
  terms_accepted_at       timestamptz not null,
  notifications_consent_at timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create unique index profiles_tiktok_username_key on public.profiles (tiktok_username);
create index profiles_status_idx on public.profiles (status);
create index profiles_created_at_idx on public.profiles (created_at desc);
create index profiles_email_lower_idx on public.profiles (lower(email));

create table public.admin_users (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  role       public.admin_role not null default 'admin',
  created_at timestamptz not null default now(),
  created_by uuid
);

create or replace function public.admin_role_of(uid uuid)
returns public.admin_role language sql stable security definer set search_path = public, pg_temp
as $$ select role from public.admin_users where user_id = uid $$;

-- any admin role (reviewers included)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from public.admin_users where user_id = auth.uid()) $$;

-- admin or super_admin (manages members, tasks, money, settings)
create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from public.admin_users
                     where user_id = auth.uid() and role in ('super_admin', 'admin')) $$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from public.admin_users
                     where user_id = auth.uid() and role = 'super_admin') $$;

create table public.tiktok_change_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  old_username  text not null,
  new_username  text not null check (public.is_valid_tiktok_username(new_username)),
  status        public.request_status not null default 'pending',
  admin_reason  text,
  reviewed_by   uuid references public.profiles (id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create unique index tiktok_change_one_pending_per_user
  on public.tiktok_change_requests (user_id) where status = 'pending';
create unique index tiktok_change_pending_username
  on public.tiktok_change_requests (new_username) where status = 'pending';

create table public.admin_member_notes (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.profiles (id) on delete cascade,
  author_id  uuid not null references public.profiles (id),
  note       text not null check (char_length(note) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index admin_member_notes_member_idx on public.admin_member_notes (member_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Audit log (insert-only)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  actor_role  text,
  action      text not null,
  entity_type text not null,
  entity_id   text,
  old_data    jsonb,
  new_data    jsonb,
  reason      text,
  created_at  timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create or replace function public._audit(
  p_action text, p_entity_type text, p_entity_id text,
  p_old jsonb default null, p_new jsonb default null, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, old_data, new_data, reason)
  values (auth.uid(),
          coalesce(public.admin_role_of(auth.uid())::text,
                   case when auth.uid() is null then 'system' else 'member' end),
          p_action, p_entity_type, p_entity_id, p_old, p_new, p_reason);
end $$;

create or replace function public._forbid_mutation()
returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end $$;

create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public._forbid_mutation();

-- generic row audit for admin-managed tables
create or replace function public._audit_row()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform public._audit(lower(tg_op), tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id',
             (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'user_id'),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create or replace function public._touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public._touch_updated_at();

-- member-editable profile columns are limited by column grants (see bottom);
-- changes made by a member to their own row are still recorded.
create or replace function public._audit_profile_self_update()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() = new.id and (old.full_name, old.phone, old.locale) is distinct from (new.full_name, new.phone, new.locale) then
    perform public._audit('profile_self_update', 'profile', new.id::text,
      jsonb_build_object('full_name', old.full_name, 'phone', old.phone, 'locale', old.locale),
      jsonb_build_object('full_name', new.full_name, 'phone', new.phone, 'locale', new.locale));
  end if;
  if old.phone is distinct from new.phone then
    new.phone_verified := false;
  end if;
  return new;
end $$;
create trigger profiles_self_update_audit before update on public.profiles
  for each row execute function public._audit_profile_self_update();

create trigger admin_users_audit after insert or update or delete on public.admin_users
  for each row execute function public._audit_row();
create trigger platform_settings_audit after update on public.platform_settings
  for each row execute function public._audit_row();

-- ---------------------------------------------------------------------------
-- Tasks & distribution
-- ---------------------------------------------------------------------------
create table public.tasks (
  id                     uuid primary key default gen_random_uuid(),
  title                  text not null check (char_length(btrim(title)) between 3 and 200),
  description            text not null default '',
  content_url            text not null check (content_url ~* '^https://'),
  thumbnail_url          text check (thumbnail_url is null or thumbnail_url ~* '^https://'),
  campaign_name          text not null default '',
  reward_amount          numeric(12,2) not null default 1.00 check (reward_amount > 0),
  target_members         integer not null check (target_members > 0),
  required_submissions   integer not null check (required_submissions > 0),
  budget                 numeric(12,2) check (budget is null or budget > 0),
  starts_at              timestamptz not null default now(),
  ends_at                timestamptz,
  status                 public.task_status not null default 'draft',
  distribution_status    public.distribution_status not null default 'idle',
  batch_size             integer check (batch_size is null or batch_size between 1 and 5000),
  batch_interval_minutes integer check (batch_interval_minutes is null or batch_interval_minutes between 1 and 1440),
  next_batch_at          timestamptz,
  distribution_failures  integer not null default 0,
  distribution_error     text,
  assigned_count         integer not null default 0,
  submitted_count        integer not null default 0,
  accepted_count         integer not null default 0,
  rejected_count         integer not null default 0,
  created_by             uuid references public.profiles (id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index tasks_status_idx on public.tasks (status, created_at desc);
create index tasks_distribution_due_idx on public.tasks (next_batch_at) where distribution_status = 'running';

create trigger tasks_touch before update on public.tasks
  for each row execute function public._touch_updated_at();
-- audit admin changes to tasks, but not counter / scheduler bookkeeping
create or replace function public._audit_task_row()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  noise text[] := array['assigned_count','submitted_count','accepted_count','rejected_count',
                        'updated_at','next_batch_at','distribution_failures','distribution_error'];
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - noise) = (to_jsonb(new) - noise) then
    return new;
  end if;
  perform public._audit('task_' || lower(tg_op), 'task',
    coalesce(new.id, old.id)::text,
    case when tg_op <> 'INSERT' then to_jsonb(old) - noise end,
    case when tg_op <> 'DELETE' then to_jsonb(new) - noise end);
  return coalesce(new, old);
end $$;

create trigger tasks_audit after insert or update or delete on public.tasks
  for each row execute function public._audit_task_row();

-- reward cannot change once members were assigned (they were promised that amount)
create or replace function public._lock_task_reward()
returns trigger language plpgsql as $$
begin
  if old.assigned_count > 0 and new.reward_amount <> old.reward_amount then
    raise exception 'reward_locked_after_distribution' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger tasks_lock_reward before update of reward_amount on public.tasks
  for each row execute function public._lock_task_reward();

create table public.distribution_batches (
  id             uuid primary key default gen_random_uuid(),
  task_id        uuid not null references public.tasks (id) on delete cascade,
  batch_no       integer not null,
  planned_size   integer not null,
  assigned_count integer not null default 0,
  status         public.batch_status not null default 'running',
  error          text,
  started_at     timestamptz not null default now(),
  completed_at   timestamptz,
  unique (task_id, batch_no)
);
create index distribution_batches_task_idx on public.distribution_batches (task_id, batch_no desc);
create index distribution_batches_failed_idx on public.distribution_batches (started_at desc) where status = 'failed';

create table public.task_assignments (
  id                uuid primary key default gen_random_uuid(),
  task_id           uuid not null references public.tasks (id) on delete cascade,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  batch_id          uuid references public.distribution_batches (id) on delete set null,
  status            public.assignment_status not null default 'assigned',
  assigned_at       timestamptz not null default now(),
  opened_at         timestamptz,
  content_opened_at timestamptz,
  submitted_at      timestamptz,
  reminder_sent_at  timestamptz,
  unique (task_id, user_id)          -- a task is never sent twice to the same member
);
create index task_assignments_user_idx on public.task_assignments (user_id, assigned_at desc);
create index task_assignments_reminder_idx on public.task_assignments (assigned_at)
  where status in ('assigned', 'opened') and reminder_sent_at is null;

create table public.task_submissions (
  id               uuid primary key default gen_random_uuid(),
  assignment_id    uuid not null unique references public.task_assignments (id) on delete cascade,
  task_id          uuid not null references public.tasks (id) on delete cascade,
  user_id          uuid not null references public.profiles (id) on delete cascade,
  watched_fully    boolean not null,
  clarity_rating   smallint not null check (clarity_rating between 1 and 5),
  enjoyment_rating smallint not null check (enjoyment_rating between 1 and 5),
  liked_most       text not null check (char_length(btrim(liked_most)) between 10 and 2000),
  improvement      text not null check (char_length(btrim(improvement)) between 10 and 2000),
  overall_rating   smallint not null check (overall_rating between 1 and 5),
  notes            text check (notes is null or char_length(notes) <= 2000),
  status           public.submission_status not null default 'pending',
  reward_amount    numeric(12,2) not null,
  reward_status    public.reward_status not null default 'pending',
  review_reason    text,
  reviewed_at      timestamptz,
  credited_at      timestamptz,
  created_at       timestamptz not null default now()
);
create index task_submissions_status_idx on public.task_submissions (status, created_at);
create index task_submissions_task_idx on public.task_submissions (task_id, status);
create index task_submissions_user_idx on public.task_submissions (user_id, created_at desc);

create table public.task_reviews (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.task_submissions (id) on delete cascade,
  decision      public.submission_status not null check (decision in ('accepted', 'rejected')),
  reason        text,
  reviewer_id   uuid not null references public.profiles (id),
  created_at    timestamptz not null default now(),
  check (decision = 'accepted' or char_length(btrim(coalesce(reason, ''))) >= 3)
);

-- ---------------------------------------------------------------------------
-- Wallets
-- ---------------------------------------------------------------------------
create table public.wallets (
  user_id           uuid primary key references public.profiles (id) on delete cascade,
  pending_balance   numeric(12,2) not null default 0 check (pending_balance >= 0),
  available_balance numeric(12,2) not null default 0 check (available_balance >= 0),
  held_balance      numeric(12,2) not null default 0 check (held_balance >= 0),
  total_earned      numeric(12,2) not null default 0 check (total_earned >= 0),
  total_withdrawn   numeric(12,2) not null default 0 check (total_withdrawn >= 0),
  updated_at        timestamptz not null default now()
);

create table public.wallet_transactions (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references public.wallets (user_id) on delete cascade,
  type              public.wallet_tx_type not null,
  amount            numeric(12,2) not null check (amount > 0),
  delta_pending     numeric(12,2) not null default 0,
  delta_available   numeric(12,2) not null default 0,
  delta_held        numeric(12,2) not null default 0,
  available_after   numeric(12,2) not null,
  pending_after     numeric(12,2) not null,
  reference_type    text,
  reference_id      uuid,
  description       text,
  created_by        uuid,
  created_at        timestamptz not null default now()
);
create index wallet_transactions_user_idx on public.wallet_transactions (user_id, created_at desc);
-- one ledger entry of each reward/withdrawal kind per referenced object: no double rewards
create unique index wallet_transactions_once_per_reference
  on public.wallet_transactions (type, reference_id)
  where type in ('reward_pending', 'reward_rejected', 'reward_credited',
                 'withdrawal_hold', 'withdrawal_released', 'withdrawal_paid');

create trigger wallet_transactions_append_only before update or delete on public.wallet_transactions
  for each row execute function public._forbid_mutation();

-- The ONLY way balances change. Not executable by clients.
create or replace function public._post_wallet_tx(
  p_user uuid, p_type public.wallet_tx_type, p_amount numeric,
  p_d_pending numeric, p_d_available numeric, p_d_held numeric,
  p_ref_type text, p_ref_id uuid, p_description text,
  p_d_earned numeric default 0, p_d_withdrawn numeric default 0)
returns bigint language plpgsql security definer set search_path = public, pg_temp
as $$
declare w public.wallets; tx_id bigint;
begin
  update public.wallets
     set pending_balance   = pending_balance + p_d_pending,
         available_balance = available_balance + p_d_available,
         held_balance      = held_balance + p_d_held,
         total_earned      = total_earned + p_d_earned,
         total_withdrawn   = total_withdrawn + p_d_withdrawn,
         updated_at        = now()
   where user_id = p_user
  returning * into w;
  if not found then raise exception 'wallet_not_found' using errcode = 'P0002'; end if;

  insert into public.wallet_transactions
    (user_id, type, amount, delta_pending, delta_available, delta_held,
     available_after, pending_after, reference_type, reference_id, description, created_by)
  values (p_user, p_type, p_amount, p_d_pending, p_d_available, p_d_held,
          w.available_balance, w.pending_balance, p_ref_type, p_ref_id, p_description, auth.uid())
  returning id into tx_id;
  return tx_id;
end $$;

-- ---------------------------------------------------------------------------
-- Withdrawals (bank data is encrypted by the server with AES-256-GCM before it
-- reaches the database; only the last 4 IBAN characters are stored in clear)
-- ---------------------------------------------------------------------------
create table public.withdrawal_requests (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  amount            numeric(12,2) not null check (amount > 0),
  bank_name         text not null check (char_length(btrim(bank_name)) between 2 and 120),
  account_holder    text not null check (char_length(btrim(account_holder)) between 2 and 120),
  iban_encrypted    text not null,
  iban_last4        text not null check (iban_last4 ~ '^[0-9A-Z]{4}$'),
  status            public.withdrawal_status not null default 'new',
  rejection_reason  text,
  payment_reference text,
  admin_note        text,
  reviewed_by       uuid references public.profiles (id),
  reviewed_at       timestamptz,
  paid_at           timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (status <> 'paid' or char_length(btrim(coalesce(payment_reference, ''))) >= 3),
  check (status <> 'rejected' or char_length(btrim(coalesce(rejection_reason, ''))) >= 3)
);
create index withdrawal_requests_status_idx on public.withdrawal_requests (status, created_at);
create index withdrawal_requests_user_idx on public.withdrawal_requests (user_id, created_at desc);
create trigger withdrawal_requests_touch before update on public.withdrawal_requests
  for each row execute function public._touch_updated_at();

-- ---------------------------------------------------------------------------
-- Notifications (preferences + log that doubles as the delivery queue)
-- ---------------------------------------------------------------------------
create table public.notification_preferences (
  user_id               uuid primary key references public.profiles (id) on delete cascade,
  email_enabled         boolean not null default true,
  whatsapp_enabled      boolean not null default false,
  whatsapp_consent_at   timestamptz,
  notify_new_task       boolean not null default true,
  notify_reminders      boolean not null default true,
  notify_reviews        boolean not null default true,
  notify_rewards        boolean not null default true,
  notify_withdrawals    boolean not null default true,
  updated_at            timestamptz not null default now()
);
create trigger notification_preferences_touch before update on public.notification_preferences
  for each row execute function public._touch_updated_at();

create or replace function public._whatsapp_consent_stamp()
returns trigger language plpgsql as $$
begin
  if new.whatsapp_enabled and (tg_op = 'INSERT' or not old.whatsapp_enabled) then
    new.whatsapp_consent_at := now();
  end if;
  return new;
end $$;
create trigger notification_preferences_consent before insert or update on public.notification_preferences
  for each row execute function public._whatsapp_consent_stamp();

create table public.notification_logs (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  channel             public.notification_channel not null,
  event_type          public.notification_event not null,
  payload             jsonb not null default '{}'::jsonb,
  status              public.notification_status not null default 'pending',
  attempts            integer not null default 0,
  max_attempts        integer not null default 5,
  next_attempt_at     timestamptz not null default now(),
  locked_at           timestamptz,
  last_error          text,
  provider_message_id text,
  sent_at             timestamptz,
  read_at             timestamptz,
  dedupe_key          text not null unique,
  created_at          timestamptz not null default now()
);
create index notification_logs_queue_idx on public.notification_logs (next_attempt_at)
  where status in ('pending', 'processing') and channel <> 'in_app';
create index notification_logs_inbox_idx on public.notification_logs (user_id, created_at desc)
  where channel = 'in_app';
create index notification_logs_failed_idx on public.notification_logs (created_at desc) where status = 'failed';

create or replace function public._enqueue_notification(
  p_user uuid, p_event public.notification_event, p_payload jsonb, p_dedupe text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  prefs public.notification_preferences;
  s     public.platform_settings := public.get_settings();
  wants boolean;
begin
  select * into prefs from public.notification_preferences where user_id = p_user;

  wants := case p_event
    when 'task_assigned'       then coalesce(prefs.notify_new_task, true)
    when 'task_reminder'       then coalesce(prefs.notify_reminders, true)
    when 'submission_accepted' then coalesce(prefs.notify_reviews, true)
    when 'submission_rejected' then coalesce(prefs.notify_reviews, true)
    when 'reward_credited'     then coalesce(prefs.notify_rewards, true)
    when 'withdrawal_updated'  then coalesce(prefs.notify_withdrawals, true)
    else true end;

  -- in-app inbox: always written, delivered immediately
  insert into public.notification_logs (user_id, channel, event_type, payload, status, sent_at, dedupe_key)
  values (p_user, 'in_app', p_event, p_payload, 'sent', now(), p_dedupe || ':in_app')
  on conflict (dedupe_key) do nothing;

  if wants and s.email_notifications_enabled and coalesce(prefs.email_enabled, true) then
    insert into public.notification_logs (user_id, channel, event_type, payload, max_attempts, dedupe_key)
    values (p_user, 'email', p_event, p_payload, s.notification_max_attempts, p_dedupe || ':email')
    on conflict (dedupe_key) do nothing;
  end if;

  if wants and s.whatsapp_notifications_enabled and coalesce(prefs.whatsapp_enabled, false)
     and prefs.whatsapp_consent_at is not null then
    insert into public.notification_logs (user_id, channel, event_type, payload, max_attempts, dedupe_key)
    values (p_user, 'whatsapp', p_event, p_payload, s.notification_max_attempts, p_dedupe || ':whatsapp')
    on conflict (dedupe_key) do nothing;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- New user bootstrap (runs on auth.users insert)
-- The app validates everything first; this is the database-side safety net.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  meta   jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  tiktok text  := public.normalize_tiktok_username(meta ->> 'tiktok_username');
  s      public.platform_settings := public.get_settings();
begin
  if not public.is_valid_tiktok_username(tiktok) then
    raise exception 'invalid_tiktok_username' using errcode = '22023';
  end if;
  if coalesce((meta ->> 'terms_accepted')::boolean, false) is not true then
    raise exception 'terms_not_accepted' using errcode = '22023';
  end if;
  if exists (select 1 from public.profiles where tiktok_username = tiktok)
     or exists (select 1 from public.tiktok_change_requests where new_username = tiktok and status = 'pending') then
    raise exception 'tiktok_username_taken' using errcode = '23505';
  end if;

  insert into public.profiles (id, full_name, email, phone, tiktok_username, status, locale,
                               terms_accepted_at, notifications_consent_at, email_verified)
  values (new.id,
          btrim(meta ->> 'full_name'),
          lower(new.email),
          meta ->> 'phone',
          tiktok,
          s.new_member_status,
          coalesce(nullif(meta ->> 'locale', ''), 'ar'),
          now(),
          case when coalesce((meta ->> 'notify_email')::boolean, false)
                 or coalesce((meta ->> 'notify_whatsapp')::boolean, false) then now() end,
          new.email_confirmed_at is not null);

  insert into public.wallets (user_id) values (new.id);

  insert into public.notification_preferences (user_id, email_enabled, whatsapp_enabled)
  values (new.id,
          coalesce((meta ->> 'notify_email')::boolean, true),
          coalesce((meta ->> 'notify_whatsapp')::boolean, false));

  perform public._audit('member_registered', 'profile', new.id::text, null,
    jsonb_build_object('tiktok_username', tiktok, 'email', lower(new.email)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_confirmed()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    update public.profiles set email_verified = true where id = new.id;
    perform public._enqueue_notification(new.id, 'welcome', '{}'::jsonb, 'welcome:' || new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_email_confirmed after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_email_confirmed();

-- =============================================================================
-- Member-facing RPCs
-- =============================================================================

-- Registration form helper (anon allowed). Reveals only availability.
create or replace function public.is_tiktok_username_available(p_username text)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select public.is_valid_tiktok_username(p_username)
     and not exists (select 1 from public.profiles
                     where tiktok_username = public.normalize_tiktok_username(p_username))
     and not exists (select 1 from public.tiktok_change_requests
                     where new_username = public.normalize_tiktok_username(p_username) and status = 'pending')
$$;

create or replace function public._require_active_member()
returns public.profiles language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p.status <> 'active' then raise exception 'account_not_active' using errcode = '42501'; end if;
  return p;
end $$;

create or replace function public.request_tiktok_change(p_new_username text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  p   public.profiles;
  nu  text := public.normalize_tiktok_username(p_new_username);
  s   public.platform_settings := public.get_settings();
  req public.tiktok_change_requests;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p.status = 'suspended' then raise exception 'account_not_active' using errcode = '42501'; end if;
  if not public.is_valid_tiktok_username(nu) then raise exception 'invalid_tiktok_username' using errcode = '22023'; end if;
  if nu = p.tiktok_username then raise exception 'same_username' using errcode = '22023'; end if;
  if not public.is_tiktok_username_available(nu) then raise exception 'tiktok_username_taken' using errcode = '23505'; end if;

  -- replace any earlier pending request of this member
  update public.tiktok_change_requests
     set status = 'rejected', admin_reason = 'superseded', reviewed_at = now()
   where user_id = p.id and status = 'pending';

  if s.require_tiktok_change_review then
    insert into public.tiktok_change_requests (user_id, old_username, new_username)
    values (p.id, p.tiktok_username, nu) returning * into req;
    perform public._audit('tiktok_change_requested', 'profile', p.id::text,
      jsonb_build_object('tiktok_username', p.tiktok_username), jsonb_build_object('tiktok_username', nu));
    return jsonb_build_object('status', 'pending_review', 'request_id', req.id);
  end if;

  insert into public.tiktok_change_requests (user_id, old_username, new_username, status, reviewed_at)
  values (p.id, p.tiktok_username, nu, 'approved', now());
  update public.profiles set tiktok_username = nu where id = p.id;
  perform public._audit('tiktok_changed', 'profile', p.id::text,
    jsonb_build_object('tiktok_username', p.tiktok_username), jsonb_build_object('tiktok_username', nu));
  return jsonb_build_object('status', 'applied');
end $$;

create or replace function public.open_assignment(p_assignment_id uuid, p_content_opened boolean default false)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.task_assignments
     set opened_at = coalesce(opened_at, now()),
         content_opened_at = case when p_content_opened then coalesce(content_opened_at, now()) else content_opened_at end,
         status = case when status = 'assigned' then 'opened'::public.assignment_status else status end
   where id = p_assignment_id and user_id = auth.uid();
  if not found then raise exception 'assignment_not_found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.submit_task(
  p_assignment_id uuid, p_watched_fully boolean, p_clarity smallint, p_enjoyment smallint,
  p_liked_most text, p_improvement text, p_overall smallint, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  p   public.profiles := public._require_active_member();
  a   public.task_assignments;
  t   public.tasks;
  sub_id uuid;
begin
  select * into a from public.task_assignments where id = p_assignment_id and user_id = p.id for update;
  if not found then raise exception 'assignment_not_found' using errcode = 'P0002'; end if;
  if a.status in ('submitted') then raise exception 'already_submitted' using errcode = '23505'; end if;
  if a.status in ('expired', 'cancelled') then raise exception 'assignment_closed' using errcode = '22023'; end if;

  select * into t from public.tasks where id = a.task_id;
  if t.status not in ('active', 'completed') then raise exception 'task_not_open' using errcode = '22023'; end if;
  if t.starts_at > now() then raise exception 'task_not_started' using errcode = '22023'; end if;
  if t.ends_at is not null and t.ends_at < now() then raise exception 'task_ended' using errcode = '22023'; end if;

  insert into public.task_submissions
    (assignment_id, task_id, user_id, watched_fully, clarity_rating, enjoyment_rating,
     liked_most, improvement, overall_rating, notes, reward_amount)
  values (a.id, t.id, p.id, p_watched_fully, p_clarity, p_enjoyment,
          btrim(p_liked_most), btrim(p_improvement), p_overall, nullif(btrim(coalesce(p_notes, '')), ''),
          t.reward_amount)
  returning id into sub_id;

  update public.task_assignments set status = 'submitted', submitted_at = now(),
         opened_at = coalesce(opened_at, now()) where id = a.id;
  update public.tasks set submitted_count = submitted_count + 1 where id = t.id;

  perform public._post_wallet_tx(p.id, 'reward_pending', t.reward_amount,
    t.reward_amount, 0, 0, 'task_submission', sub_id, t.title);
  return sub_id;
end $$;

create or replace function public.request_withdrawal(
  p_amount numeric, p_bank_name text, p_account_holder text, p_iban_encrypted text, p_iban_last4 text)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  p  public.profiles := public._require_active_member();
  s  public.platform_settings := public.get_settings();
  w  public.wallets;
  wid uuid;
begin
  if p_amount is null or p_amount < s.min_withdrawal then
    raise exception 'below_minimum_withdrawal' using errcode = '22023';
  end if;
  if p_amount <> round(p_amount, 2) then raise exception 'invalid_amount' using errcode = '22023'; end if;

  select * into w from public.wallets where user_id = p.id for update;
  if w.available_balance < p_amount then raise exception 'insufficient_balance' using errcode = '22023'; end if;
  if exists (select 1 from public.withdrawal_requests
             where user_id = p.id and status in ('new', 'under_review', 'approved')) then
    raise exception 'withdrawal_already_open' using errcode = '23505';
  end if;

  insert into public.withdrawal_requests (user_id, amount, bank_name, account_holder, iban_encrypted, iban_last4)
  values (p.id, p_amount, btrim(p_bank_name), btrim(p_account_holder), p_iban_encrypted, upper(p_iban_last4))
  returning id into wid;

  perform public._post_wallet_tx(p.id, 'withdrawal_hold', p_amount, 0, -p_amount, p_amount,
    'withdrawal_request', wid, null);
  perform public._audit('withdrawal_requested', 'withdrawal_request', wid::text, null,
    jsonb_build_object('amount', p_amount, 'iban_last4', upper(p_iban_last4)));
  return wid;
end $$;

-- Phone verification goes through Supabase Auth (SMS OTP). This copies the
-- result to the profile only when Auth confirms the SAME number.
create or replace function public.sync_phone_verification()
returns boolean language plpgsql security definer set search_path = public, pg_temp
as $$
declare ok boolean;
begin
  select coalesce(u.phone_confirmed_at is not null
                  and regexp_replace(coalesce(u.phone, ''), '^\+', '') = regexp_replace(p.phone, '^\+', ''), false)
    into ok
    from public.profiles p join auth.users u on u.id = p.id
   where p.id = auth.uid();
  update public.profiles set phone_verified = coalesce(ok, false) where id = auth.uid();
  return coalesce(ok, false);
end $$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns integer language plpgsql security definer set search_path = public, pg_temp
as $$
declare n integer;
begin
  update public.notification_logs set read_at = now()
   where user_id = auth.uid() and channel = 'in_app' and read_at is null
     and (p_ids is null or id = any (p_ids));
  get diagnostics n = row_count;
  return n;
end $$;

-- =============================================================================
-- Admin RPCs
-- =============================================================================
create or replace function public._require_role(p_level text)
returns void language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if p_level = 'reviewer' and not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  elsif p_level = 'manager' and not public.is_manager() then
    raise exception 'forbidden' using errcode = '42501';
  elsif p_level = 'super' and not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

-- Credit an accepted reward to the available balance (idempotent by unique index).
create or replace function public._credit_submission(p_sub public.task_submissions)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare title text;
begin
  select t.title into title from public.tasks t where t.id = p_sub.task_id;
  perform public._post_wallet_tx(p_sub.user_id, 'reward_credited', p_sub.reward_amount,
    -p_sub.reward_amount, p_sub.reward_amount, 0, 'task_submission', p_sub.id, title,
    p_sub.reward_amount, 0);
  update public.task_submissions set reward_status = 'credited', credited_at = now() where id = p_sub.id;
  perform public._enqueue_notification(p_sub.user_id, 'reward_credited',
    jsonb_build_object('amount', p_sub.reward_amount, 'task_title', title, 'submission_id', p_sub.id),
    'reward_credited:' || p_sub.id);
end $$;

create or replace function public.admin_review_submission(
  p_submission_id uuid, p_decision public.submission_status, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  sub public.task_submissions;
  s   public.platform_settings := public.get_settings();
  title text;
begin
  perform public._require_role('reviewer');
  if p_decision not in ('accepted', 'rejected') then raise exception 'invalid_decision' using errcode = '22023'; end if;

  select * into sub from public.task_submissions where id = p_submission_id for update;
  if not found then raise exception 'submission_not_found' using errcode = 'P0002'; end if;
  if sub.status <> 'pending' then raise exception 'already_reviewed' using errcode = '23505'; end if;
  if sub.user_id = auth.uid() then raise exception 'cannot_review_own_submission' using errcode = '42501'; end if;

  insert into public.task_reviews (submission_id, decision, reason, reviewer_id)
  values (sub.id, p_decision, nullif(btrim(coalesce(p_reason, '')), ''), auth.uid());

  select t.title into title from public.tasks t where t.id = sub.task_id;

  if p_decision = 'accepted' then
    update public.task_submissions
       set status = 'accepted', reward_status = 'accepted', review_reason = nullif(btrim(coalesce(p_reason, '')), ''),
           reviewed_at = now()
     where id = sub.id returning * into sub;
    update public.tasks set accepted_count = accepted_count + 1 where id = sub.task_id;
    perform public._enqueue_notification(sub.user_id, 'submission_accepted',
      jsonb_build_object('task_title', title, 'amount', sub.reward_amount, 'submission_id', sub.id),
      'submission_accepted:' || sub.id);
    if s.auto_credit_on_approval then
      perform public._credit_submission(sub);
    end if;
  else
    update public.task_submissions
       set status = 'rejected', reward_status = 'rejected', review_reason = btrim(p_reason), reviewed_at = now()
     where id = sub.id;
    update public.tasks set rejected_count = rejected_count + 1 where id = sub.task_id;
    perform public._post_wallet_tx(sub.user_id, 'reward_rejected', sub.reward_amount,
      -sub.reward_amount, 0, 0, 'task_submission', sub.id, title);
    perform public._enqueue_notification(sub.user_id, 'submission_rejected',
      jsonb_build_object('task_title', title, 'reason', btrim(p_reason), 'submission_id', sub.id),
      'submission_rejected:' || sub.id);
  end if;

  perform public._audit('submission_' || p_decision::text, 'task_submission', sub.id::text,
    null, jsonb_build_object('decision', p_decision, 'user_id', sub.user_id, 'amount', sub.reward_amount), p_reason);
end $$;

create or replace function public.admin_credit_reward(p_submission_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare sub public.task_submissions;
begin
  perform public._require_role('manager');
  select * into sub from public.task_submissions where id = p_submission_id for update;
  if not found then raise exception 'submission_not_found' using errcode = 'P0002'; end if;
  if sub.reward_status <> 'accepted' then raise exception 'reward_not_creditable' using errcode = '22023'; end if;
  perform public._credit_submission(sub);
  perform public._audit('reward_credited', 'task_submission', sub.id::text, null,
    jsonb_build_object('amount', sub.reward_amount, 'user_id', sub.user_id));
end $$;

create or replace function public.admin_set_member_status(
  p_member_id uuid, p_status public.account_status, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare old_p public.profiles;
begin
  perform public._require_role('manager');
  select * into old_p from public.profiles where id = p_member_id for update;
  if not found then raise exception 'member_not_found' using errcode = 'P0002'; end if;
  if p_status = 'suspended' and char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  update public.profiles set status = p_status, status_reason = nullif(btrim(coalesce(p_reason, '')), '')
   where id = p_member_id;
  perform public._audit('member_status_changed', 'profile', p_member_id::text,
    jsonb_build_object('status', old_p.status), jsonb_build_object('status', p_status), p_reason);
  perform public._enqueue_notification(p_member_id, 'account_status_changed',
    jsonb_build_object('status', p_status, 'reason', p_reason),
    'account_status:' || p_member_id || ':' || extract(epoch from clock_timestamp())::text);
end $$;

create or replace function public.admin_add_member_note(p_member_id uuid, p_note text)
returns uuid language plpgsql security definer set search_path = public, pg_temp
as $$
declare nid uuid;
begin
  perform public._require_role('reviewer');
  insert into public.admin_member_notes (member_id, author_id, note)
  values (p_member_id, auth.uid(), btrim(p_note)) returning id into nid;
  perform public._audit('member_note_added', 'profile', p_member_id::text, null, jsonb_build_object('note_id', nid));
  return nid;
end $$;

create or replace function public.admin_review_tiktok_change(p_request_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare r public.tiktok_change_requests;
begin
  perform public._require_role('manager');
  select * into r from public.tiktok_change_requests where id = p_request_id for update;
  if not found or r.status <> 'pending' then raise exception 'request_not_pending' using errcode = '22023'; end if;

  if p_approve then
    if exists (select 1 from public.profiles where tiktok_username = r.new_username and id <> r.user_id) then
      raise exception 'tiktok_username_taken' using errcode = '23505';
    end if;
    update public.tiktok_change_requests
       set status = 'approved', admin_reason = p_reason, reviewed_by = auth.uid(), reviewed_at = now()
     where id = r.id;
    update public.profiles set tiktok_username = r.new_username where id = r.user_id;
  else
    update public.tiktok_change_requests
       set status = 'rejected', admin_reason = p_reason, reviewed_by = auth.uid(), reviewed_at = now()
     where id = r.id;
  end if;
  perform public._audit(case when p_approve then 'tiktok_change_approved' else 'tiktok_change_rejected' end,
    'profile', r.user_id::text, jsonb_build_object('tiktok_username', r.old_username),
    jsonb_build_object('tiktok_username', r.new_username), p_reason);
end $$;

-- Exceptional cases (e.g. a username was squatted): a manager may set it directly.
create or replace function public.admin_set_tiktok_username(p_member_id uuid, p_username text, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare old_u text; nu text := public.normalize_tiktok_username(p_username);
begin
  perform public._require_role('manager');
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  if not public.is_valid_tiktok_username(nu) then raise exception 'invalid_tiktok_username' using errcode = '22023'; end if;
  select tiktok_username into old_u from public.profiles where id = p_member_id for update;
  if not found then raise exception 'member_not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.profiles where tiktok_username = nu and id <> p_member_id) then
    raise exception 'tiktok_username_taken' using errcode = '23505';
  end if;
  update public.profiles set tiktok_username = nu where id = p_member_id;
  perform public._audit('tiktok_set_by_admin', 'profile', p_member_id::text,
    jsonb_build_object('tiktok_username', old_u), jsonb_build_object('tiktok_username', nu), p_reason);
end $$;

create or replace function public.admin_update_withdrawal(
  p_withdrawal_id uuid, p_status public.withdrawal_status,
  p_reason text default null, p_reference text default null, p_note text default null)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare wr public.withdrawal_requests;
begin
  perform public._require_role('manager');
  select * into wr from public.withdrawal_requests where id = p_withdrawal_id for update;
  if not found then raise exception 'withdrawal_not_found' using errcode = 'P0002'; end if;

  -- allowed transitions
  if not ( (wr.status = 'new'          and p_status in ('under_review', 'approved', 'rejected'))
        or (wr.status = 'under_review' and p_status in ('approved', 'rejected'))
        or (wr.status = 'approved'     and p_status in ('paid', 'rejected')) ) then
    raise exception 'invalid_transition' using errcode = '22023';
  end if;

  update public.withdrawal_requests
     set status = p_status,
         rejection_reason  = case when p_status = 'rejected' then btrim(p_reason) else rejection_reason end,
         payment_reference = case when p_status = 'paid' then btrim(p_reference) else payment_reference end,
         admin_note  = coalesce(nullif(btrim(coalesce(p_note, '')), ''), admin_note),
         reviewed_by = auth.uid(), reviewed_at = now(),
         paid_at     = case when p_status = 'paid' then now() else paid_at end
   where id = wr.id;

  if p_status = 'rejected' then
    perform public._post_wallet_tx(wr.user_id, 'withdrawal_released', wr.amount, 0, wr.amount, -wr.amount,
      'withdrawal_request', wr.id, p_reason);
  elsif p_status = 'paid' then
    perform public._post_wallet_tx(wr.user_id, 'withdrawal_paid', wr.amount, 0, 0, -wr.amount,
      'withdrawal_request', wr.id, 'ref: ' || btrim(p_reference), 0, wr.amount);
  end if;

  perform public._audit('withdrawal_' || p_status::text, 'withdrawal_request', wr.id::text,
    jsonb_build_object('status', wr.status), jsonb_build_object('status', p_status, 'reference', p_reference), p_reason);
  perform public._enqueue_notification(wr.user_id, 'withdrawal_updated',
    jsonb_build_object('status', p_status, 'amount', wr.amount, 'reason', p_reason, 'withdrawal_id', wr.id),
    'withdrawal:' || wr.id || ':' || p_status::text);
end $$;

-- Returns the encrypted IBAN to finance managers only, and records who looked.
create or replace function public.admin_reveal_bank_details(p_withdrawal_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp
as $$
declare enc text;
begin
  perform public._require_role('manager');
  select iban_encrypted into enc from public.withdrawal_requests where id = p_withdrawal_id;
  if not found then raise exception 'withdrawal_not_found' using errcode = 'P0002'; end if;
  perform public._audit('bank_details_viewed', 'withdrawal_request', p_withdrawal_id::text);
  return enc;
end $$;

create or replace function public.admin_wallet_adjustment(p_member_id uuid, p_amount numeric, p_credit boolean, p_reason text)
returns bigint language plpgsql security definer set search_path = public, pg_temp
as $$
declare tx bigint;
begin
  perform public._require_role('super');
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  if p_credit then
    tx := public._post_wallet_tx(p_member_id, 'adjustment_credit', p_amount, 0, p_amount, 0, 'adjustment', null, p_reason, p_amount, 0);
  else
    tx := public._post_wallet_tx(p_member_id, 'adjustment_debit', p_amount, 0, -p_amount, 0, 'adjustment', null, p_reason);
  end if;
  perform public._audit('wallet_adjustment', 'wallet', p_member_id::text, null,
    jsonb_build_object('amount', p_amount, 'credit', p_credit, 'tx_id', tx), p_reason);
  return tx;
end $$;

-- ---------------------------------------------------------------------------
-- Distribution control (admin)
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_distribution(p_task_id uuid, p_action text)
returns public.tasks language plpgsql security definer set search_path = public, pg_temp
as $$
declare t public.tasks;
begin
  perform public._require_role('manager');
  select * into t from public.tasks where id = p_task_id for update;
  if not found then raise exception 'task_not_found' using errcode = 'P0002'; end if;

  if p_action = 'start' then
    if t.status not in ('draft', 'active', 'paused') then raise exception 'task_not_startable' using errcode = '22023'; end if;
    if t.distribution_status not in ('idle', 'paused', 'failed', 'completed') then
      raise exception 'invalid_transition' using errcode = '22023';
    end if;
    update public.tasks set status = 'active', distribution_status = 'running',
           next_batch_at = greatest(now(), starts_at), distribution_failures = 0, distribution_error = null
     where id = t.id returning * into t;
  elsif p_action = 'pause' then
    if t.distribution_status <> 'running' then raise exception 'invalid_transition' using errcode = '22023'; end if;
    update public.tasks set distribution_status = 'paused' where id = t.id returning * into t;
  elsif p_action = 'resume' then
    if t.distribution_status not in ('paused', 'failed') or t.status not in ('active', 'paused') then
      raise exception 'invalid_transition' using errcode = '22023';
    end if;
    update public.tasks set status = 'active', distribution_status = 'running', next_batch_at = now(),
           distribution_failures = 0, distribution_error = null
     where id = t.id returning * into t;
  elsif p_action = 'pause_task' then
    update public.tasks set status = 'paused',
           distribution_status = case when distribution_status = 'running' then 'paused'::public.distribution_status else distribution_status end
     where id = t.id returning * into t;
  elsif p_action = 'cancel' then
    update public.tasks set status = 'cancelled', distribution_status = 'cancelled', next_batch_at = null
     where id = t.id returning * into t;
    update public.task_assignments set status = 'cancelled'
     where task_id = t.id and status in ('assigned', 'opened');
  elsif p_action = 'archive' then
    if t.distribution_status = 'running' then raise exception 'pause_distribution_first' using errcode = '22023'; end if;
    update public.tasks set status = 'archived' where id = t.id returning * into t;
  else
    raise exception 'unknown_action' using errcode = '22023';
  end if;
  return t;
end $$;

-- ---------------------------------------------------------------------------
-- Background jobs (service_role / pg_cron only)
-- ---------------------------------------------------------------------------

-- Distribute ONE batch for ONE task. Safe to call concurrently (SKIP LOCKED).
create or replace function public.process_task_distribution(p_task_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  t          public.tasks;
  s          public.platform_settings := public.get_settings();
  remaining  integer;
  by_budget  integer;
  size       integer;
  b_id       uuid;
  b_no       integer;
  n          integer := 0;
  r          record;
  err        text;
  done_reason text;
begin
  select * into t from public.tasks where id = p_task_id for update skip locked;
  if not found then return jsonb_build_object('skipped', 'locked_or_missing'); end if;
  if t.distribution_status <> 'running' or t.status <> 'active' then
    return jsonb_build_object('skipped', 'not_running');
  end if;
  if t.next_batch_at is not null and t.next_batch_at > now() then
    return jsonb_build_object('skipped', 'not_due');
  end if;

  if t.ends_at is not null and t.ends_at <= now() then
    update public.tasks set distribution_status = 'completed', status = 'completed', next_batch_at = null,
           distribution_error = 'task_ended' where id = t.id;
    return jsonb_build_object('completed', 'task_ended');
  end if;

  remaining := t.target_members - t.assigned_count;
  if t.budget is not null then
    by_budget := floor(t.budget / t.reward_amount)::integer - t.assigned_count;
    remaining := least(remaining, by_budget);
  end if;
  if remaining <= 0 then
    update public.tasks set distribution_status = 'completed', status = 'completed', next_batch_at = null,
           distribution_error = null where id = t.id;
    return jsonb_build_object('completed', 'target_or_budget_reached');
  end if;

  size := least(coalesce(t.batch_size, s.batch_size), remaining);
  select coalesce(max(batch_no), 0) + 1 into b_no from public.distribution_batches where task_id = t.id;
  insert into public.distribution_batches (task_id, batch_no, planned_size)
  values (t.id, b_no, size) returning id into b_id;

  begin
    for r in
      with eligible as (
        select p.id
          from public.profiles p
         where p.status = 'active'
           and p.email_verified
           and not exists (select 1 from public.task_assignments a where a.task_id = t.id and a.user_id = p.id)
         order by random()
         limit size
      )
      insert into public.task_assignments (task_id, user_id, batch_id)
      select t.id, e.id, b_id from eligible e
      on conflict (task_id, user_id) do nothing
      returning id, user_id
    loop
      n := n + 1;
      perform public._enqueue_notification(r.user_id, 'task_assigned',
        jsonb_build_object('task_id', t.id, 'assignment_id', r.id, 'task_title', t.title,
                           'reward', t.reward_amount, 'ends_at', t.ends_at),
        'task_assigned:' || r.id);
    end loop;

    update public.distribution_batches set status = 'completed', assigned_count = n, completed_at = now()
     where id = b_id;

    done_reason := case
      when t.assigned_count + n >= t.target_members then 'target_reached'
      when t.budget is not null and t.assigned_count + n >= floor(t.budget / t.reward_amount) then 'budget_reached'
      when n = 0 then 'no_eligible_members'
      else null end;

    update public.tasks
       set assigned_count = assigned_count + n,
           distribution_failures = 0,
           distribution_error = case when done_reason = 'no_eligible_members' then done_reason else null end,
           distribution_status = case when done_reason is null then 'running'::public.distribution_status
                                      when done_reason = 'no_eligible_members' then 'paused'::public.distribution_status
                                      else 'completed'::public.distribution_status end,
           status = case when done_reason in ('target_reached', 'budget_reached') then 'completed'::public.task_status
                         else status end,
           next_batch_at = case when done_reason is null
                                then now() + make_interval(mins => coalesce(t.batch_interval_minutes, s.batch_interval_minutes))
                           end
     where id = t.id;

    return jsonb_build_object('batch_no', b_no, 'assigned', n, 'done', done_reason);
  exception when others then
    get stacked diagnostics err = message_text;
    update public.distribution_batches set status = 'failed', error = err, completed_at = now() where id = b_id;
    update public.tasks
       set distribution_failures = distribution_failures + 1,
           distribution_error = err,
           distribution_status = case when distribution_failures + 1 > s.max_batch_retries
                                      then 'failed'::public.distribution_status else distribution_status end,
           next_batch_at = now() + make_interval(mins => least(60, power(2, distribution_failures)::integer))
     where id = t.id;
    return jsonb_build_object('batch_no', b_no, 'error', err);
  end;
end $$;

create or replace function public.process_due_distributions(p_limit integer default 25)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; results jsonb := '[]'::jsonb;
begin
  -- close tasks whose window has passed
  update public.tasks set status = 'completed',
         distribution_status = case when distribution_status in ('running', 'paused') then 'completed'::public.distribution_status else distribution_status end,
         next_batch_at = null
   where status = 'active' and ends_at is not null and ends_at <= now();
  update public.task_assignments a set status = 'expired'
    from public.tasks t
   where a.task_id = t.id and a.status in ('assigned', 'opened') and t.ends_at is not null and t.ends_at <= now();

  for r in select id from public.tasks
            where distribution_status = 'running' and status = 'active'
              and (next_batch_at is null or next_batch_at <= now())
            order by next_batch_at nulls first limit p_limit
  loop
    results := results || jsonb_build_object('task_id', r.id, 'result', public.process_task_distribution(r.id));
  end loop;
  return results;
end $$;

create or replace function public.enqueue_due_reminders(p_limit integer default 1000)
returns integer language plpgsql security definer set search_path = public, pg_temp
as $$
declare s public.platform_settings := public.get_settings(); r record; n integer := 0;
begin
  for r in
    select a.id, a.user_id, a.task_id, t.title, t.ends_at
      from public.task_assignments a join public.tasks t on t.id = a.task_id
     where a.status in ('assigned', 'opened') and a.reminder_sent_at is null
       and a.assigned_at <= now() - make_interval(hours => s.reminder_after_hours)
       and t.status in ('active', 'completed') and (t.ends_at is null or t.ends_at > now())
     order by a.assigned_at limit p_limit
     for update of a skip locked
  loop
    update public.task_assignments set reminder_sent_at = now() where id = r.id;
    perform public._enqueue_notification(r.user_id, 'task_reminder',
      jsonb_build_object('task_id', r.task_id, 'assignment_id', r.id, 'task_title', r.title, 'ends_at', r.ends_at),
      'task_reminder:' || r.id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Claim external notifications for the delivery worker.
create or replace function public.claim_notifications(p_limit integer default 50)
returns table (
  id uuid, user_id uuid, channel public.notification_channel, event_type public.notification_event,
  payload jsonb, attempts integer, full_name text, email text, phone text, locale text, member_no text)
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  return query
  with picked as (
    select n.id from public.notification_logs n
     where n.channel <> 'in_app'
       and ((n.status = 'pending' and n.next_attempt_at <= now())
         or (n.status = 'processing' and n.locked_at < now() - interval '10 minutes'))
     order by n.next_attempt_at
     limit p_limit
     for update skip locked
  ), upd as (
    update public.notification_logs n
       set status = 'processing', attempts = n.attempts + 1, locked_at = now()
      from picked where n.id = picked.id
    returning n.*
  )
  select upd.id, upd.user_id, upd.channel, upd.event_type, upd.payload, upd.attempts,
         p.full_name, p.email, p.phone, p.locale, p.member_no
    from upd join public.profiles p on p.id = upd.user_id;
end $$;

create or replace function public.complete_notification(
  p_id uuid, p_outcome public.notification_status, p_provider_id text default null, p_error text default null,
  p_permanent boolean default false)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if p_outcome = 'sent' then
    update public.notification_logs set status = 'sent', sent_at = now(), provider_message_id = p_provider_id,
           last_error = null, locked_at = null where id = p_id;
  elsif p_outcome = 'skipped' then
    update public.notification_logs set status = 'skipped', last_error = p_error, locked_at = null where id = p_id;
  else
    update public.notification_logs
       set status = case when p_permanent or attempts >= max_attempts then 'failed'::public.notification_status
                         else 'pending'::public.notification_status end,
           last_error = p_error, locked_at = null,
           next_attempt_at = now() + make_interval(mins => least(120, power(2, attempts)::integer))
     where id = p_id;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Admin dashboard stats
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  perform public._require_role('reviewer');
  return jsonb_build_object(
    'members_total',        (select count(*) from public.profiles),
    'members_active',       (select count(*) from public.profiles where status = 'active'),
    'members_new_7d',       (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'members_pending',      (select count(*) from public.profiles where status = 'pending_review'),
    'tasks_total',          (select count(*) from public.tasks where status <> 'archived'),
    'tasks_active',         (select count(*) from public.tasks where status = 'active'),
    'tasks_completed',      (select count(*) from public.tasks where status = 'completed'),
    'submissions_total',    (select count(*) from public.task_submissions),
    'submissions_pending',  (select count(*) from public.task_submissions where status = 'pending'),
    'submissions_accepted', (select count(*) from public.task_submissions where status = 'accepted'),
    'submissions_rejected', (select count(*) from public.task_submissions where status = 'rejected'),
    'rewards_total',        (select coalesce(sum(total_earned), 0) from public.wallets),
    'pending_balance_total',(select coalesce(sum(pending_balance), 0) from public.wallets),
    'available_balance_total',(select coalesce(sum(available_balance), 0) from public.wallets),
    'withdrawals_total',    (select count(*) from public.withdrawal_requests),
    'withdrawals_open',     (select count(*) from public.withdrawal_requests where status in ('new', 'under_review', 'approved')),
    'withdrawals_paid_amount', (select coalesce(sum(amount), 0) from public.withdrawal_requests where status = 'paid'),
    'tiktok_requests_pending', (select count(*) from public.tiktok_change_requests where status = 'pending'),
    'notifications_failed', (select count(*) from public.notification_logs where status = 'failed'),
    'batches_failed_7d',    (select count(*) from public.distribution_batches
                              where status = 'failed' and started_at > now() - interval '7 days')
  );
end $$;

-- Admin members list with aggregates (search by name / member no / email / TikTok)
create or replace view public.admin_member_overview
with (security_invoker = true) as
select p.id, p.member_no, p.full_name, p.email, p.phone, p.tiktok_username, p.status,
       p.email_verified, p.phone_verified, p.created_at,
       (select count(*) from public.task_assignments a where a.user_id = p.id) as tasks_count,
       (select count(*) from public.task_submissions s where s.user_id = p.id and s.status = 'accepted') as accepted_count,
       coalesce(w.total_earned, 0) as total_earned,
       coalesce(w.available_balance, 0) as available_balance,
       coalesce(w.pending_balance, 0) as pending_balance
  from public.profiles p left join public.wallets w on w.user_id = p.id;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.platform_settings        enable row level security;
alter table public.profiles                 enable row level security;
alter table public.admin_users              enable row level security;
alter table public.tiktok_change_requests   enable row level security;
alter table public.admin_member_notes       enable row level security;
alter table public.audit_logs               enable row level security;
alter table public.tasks                    enable row level security;
alter table public.distribution_batches     enable row level security;
alter table public.task_assignments         enable row level security;
alter table public.task_submissions         enable row level security;
alter table public.task_reviews             enable row level security;
alter table public.wallets                  enable row level security;
alter table public.wallet_transactions      enable row level security;
alter table public.withdrawal_requests      enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_logs        enable row level security;

create policy settings_read   on public.platform_settings for select to authenticated using (true);
create policy settings_update on public.platform_settings for update to authenticated
  using (public.is_manager()) with check (public.is_manager());

create policy profiles_read_own   on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy admin_users_read on public.admin_users for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy admin_users_manage on public.admin_users for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy tiktok_req_read on public.tiktok_change_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy notes_admin on public.admin_member_notes for select to authenticated using (public.is_admin());

create policy audit_admin on public.audit_logs for select to authenticated using (public.is_admin());

create policy tasks_read on public.tasks for select to authenticated
  using (public.is_admin()
         or exists (select 1 from public.task_assignments a where a.task_id = tasks.id and a.user_id = auth.uid()));
create policy tasks_insert on public.tasks for insert to authenticated with check (public.is_manager());
create policy tasks_update on public.tasks for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.is_manager() and status = 'draft' and assigned_count = 0);

create policy batches_admin on public.distribution_batches for select to authenticated using (public.is_admin());

create policy assignments_read on public.task_assignments for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy submissions_read on public.task_submissions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy reviews_read on public.task_reviews for select to authenticated using (public.is_admin());

create policy wallets_read on public.wallets for select to authenticated using (user_id = auth.uid() or public.is_manager());
create policy wallet_tx_read on public.wallet_transactions for select to authenticated
  using (user_id = auth.uid() or public.is_manager());

create policy withdrawals_read on public.withdrawal_requests for select to authenticated
  using (user_id = auth.uid() or public.is_manager());

create policy prefs_read   on public.notification_preferences for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy prefs_update on public.notification_preferences for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy notif_read on public.notification_logs for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- =============================================================================
-- Privileges (defence in depth on top of RLS)
-- =============================================================================
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;

grant update (full_name, phone, locale) on public.profiles to authenticated;
revoke select on public.withdrawal_requests from authenticated;
grant select (id, user_id, amount, bank_name, account_holder, iban_last4, status, rejection_reason,
              payment_reference, admin_note, reviewed_by, reviewed_at, paid_at, created_at, updated_at)
  on public.withdrawal_requests to authenticated;
grant update (email_enabled, whatsapp_enabled, notify_new_task, notify_reminders, notify_reviews,
              notify_rewards, notify_withdrawals) on public.notification_preferences to authenticated;
grant insert, update, delete on public.tasks to authenticated;           -- RLS: managers only
grant insert, update, delete on public.admin_users to authenticated;     -- RLS: super admins only
grant update (batch_size, batch_interval_minutes, default_reward, min_withdrawal, new_member_status,
              auto_credit_on_approval, require_tiktok_change_review, reminder_after_hours,
              max_batch_retries, notification_max_attempts, email_notifications_enabled,
              whatsapp_notifications_enabled, updated_at, updated_by)
  on public.platform_settings to authenticated;                          -- RLS: managers only

-- Functions: nothing is callable unless granted below.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_tiktok_username_available(text)  to anon, authenticated;
grant execute on function public.normalize_tiktok_username(text)     to anon, authenticated;
grant execute on function public.is_valid_tiktok_username(text)      to anon, authenticated;
grant execute on function public.is_admin(), public.is_manager(), public.is_super_admin(),
                          public.admin_role_of(uuid), public.get_settings() to authenticated;

grant execute on function public.request_tiktok_change(text)                     to authenticated;
grant execute on function public.open_assignment(uuid, boolean)                  to authenticated;
grant execute on function public.submit_task(uuid, boolean, smallint, smallint, text, text, smallint, text) to authenticated;
grant execute on function public.request_withdrawal(numeric, text, text, text, text) to authenticated;
grant execute on function public.mark_notifications_read(uuid[])                 to authenticated;
grant execute on function public.sync_phone_verification()                       to authenticated;

grant execute on function public.admin_review_submission(uuid, public.submission_status, text) to authenticated;
grant execute on function public.admin_credit_reward(uuid)                        to authenticated;
grant execute on function public.admin_set_member_status(uuid, public.account_status, text) to authenticated;
grant execute on function public.admin_add_member_note(uuid, text)               to authenticated;
grant execute on function public.admin_review_tiktok_change(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_tiktok_username(uuid, text, text)     to authenticated;
grant execute on function public.admin_update_withdrawal(uuid, public.withdrawal_status, text, text, text) to authenticated;
grant execute on function public.admin_wallet_adjustment(uuid, numeric, boolean, text) to authenticated;
grant execute on function public.admin_reveal_bank_details(uuid)                 to authenticated;
grant execute on function public.admin_set_distribution(uuid, text)              to authenticated;
grant execute on function public.admin_dashboard_stats()                         to authenticated;

-- background jobs: service role only (the cron route uses the service key)
grant execute on function public.process_task_distribution(uuid) to service_role;
grant execute on function public.process_due_distributions(integer) to service_role;
grant execute on function public.enqueue_due_reminders(integer) to service_role;
grant execute on function public.claim_notifications(integer) to service_role;
grant execute on function public.complete_notification(uuid, public.notification_status, text, text, boolean) to service_role;

-- trigger functions must stay executable for the owner only (they run as definer)
grant execute on function public.normalize_tiktok_username(text), public.is_valid_tiktok_username(text) to service_role;
