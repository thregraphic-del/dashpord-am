-- GROW database test suite. Runs as superuser and switches roles to simulate
-- members, admins and the background worker. Any failed assertion aborts.
\set QUIET on
create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'ASSERTION FAILED: %', msg; end if; end $$;

-- run sql and require it to fail with a message matching pattern
create function tests.expect_error(sql text, pattern text) returns void language plpgsql as $$
declare m text;
begin
  begin execute sql;
  exception when others then
    get stacked diagnostics m = message_text;
    if m !~* pattern then raise exception 'expected error ~ "%", got "%" for: %', pattern, m, sql; end if;
    return;
  end;
  raise exception 'expected error ~ "%" but statement succeeded: %', pattern, sql;
end $$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

create function tests.signup(p_email text, p_tiktok text, p_confirmed boolean default true) returns uuid
language plpgsql as $$
declare uid uuid;
begin
  insert into auth.users (email, raw_user_meta_data)
  values (p_email, jsonb_build_object('full_name', 'Member ' || p_email, 'phone', '+966500000000',
          'tiktok_username', p_tiktok, 'terms_accepted', true, 'notify_email', true))
  returning id into uid;
  if p_confirmed then update auth.users set email_confirmed_at = now() where id = uid; end if;
  return uid;
end $$;

-- ---------------------------------------------------------------------------
\echo '  · registration & TikTok username rules'
select tests.expect_error($$select tests.signup('x1@t.io', '')$$, 'invalid_tiktok_username');
select tests.expect_error($$select tests.signup('x2@t.io', '@bad name')$$, 'invalid_tiktok_username');
select tests.expect_error($$select tests.signup('x3@t.io', '@endsdot.')$$, 'invalid_tiktok_username');
select tests.expect_error($$insert into auth.users (email, raw_user_meta_data) values ('x4@t.io',
  '{"full_name":"No Terms","phone":"+966500000000","tiktok_username":"@noterms"}')$$, 'terms_not_accepted');

select set_config('t.a',     tests.signup('a@t.io', '@Member_A')::text, false);
select set_config('t.b',     tests.signup('b@t.io', '@member.b')::text, false);
select set_config('t.admin', tests.signup('admin@t.io', '@grow_admin')::text, false);
select set_config('t.rev',   tests.signup('rev@t.io', '@grow_reviewer')::text, false);
select set_config('t.unverified', tests.signup('u@t.io', '@not_verified', false)::text, false);

select tests.expect_error($$select tests.signup('dup@t.io', '@MEMBER_A')$$, 'tiktok_username_taken');
select tests.assert((select tiktok_username from profiles where id = current_setting('t.a')::uuid) = 'member_a',
  'username stored normalized without @');
select tests.assert((select member_no from profiles where id = current_setting('t.a')::uuid) ~ '^GRW-\d{6}$',
  'member number generated');
select tests.assert((select count(*) from wallets) = 5, 'wallet created per member');
select tests.assert((select count(*) from notification_logs where event_type = 'welcome' and channel = 'in_app') = 4,
  'welcome notification only after email confirmation');
select tests.assert(not is_tiktok_username_available('@member_a'), 'taken username reported unavailable');
select tests.assert(is_tiktok_username_available('@free_name'), 'free username reported available');

insert into admin_users (user_id, role) values (current_setting('t.admin')::uuid, 'super_admin'),
                                               (current_setting('t.rev')::uuid, 'reviewer');

-- 250 more verified members + 1 suspended
insert into auth.users (email, raw_user_meta_data, email_confirmed_at)
select 'bulk' || g || '@t.io',
       jsonb_build_object('full_name', 'Bulk ' || g, 'phone', '+966511111111',
                          'tiktok_username', 'bulk_' || g, 'terms_accepted', true),
       now()
  from generate_series(1, 250) g;
select set_config('t.susp', tests.signup('s@t.io', '@suspended_one')::text, false);
update profiles set status = 'suspended' where id = current_setting('t.susp')::uuid;

-- ---------------------------------------------------------------------------
\echo '  · member isolation & privileges'
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select tests.assert((select count(*) from profiles) = 1, 'member sees only own profile');
select tests.assert((select count(*) from wallets) = 1, 'member sees only own wallet');
select tests.expect_error($$update profiles set tiktok_username = 'hacked' where id = auth.uid()$$, 'permission denied');
select tests.expect_error($$update profiles set status = 'active' where id = auth.uid()$$, 'permission denied');
select tests.expect_error($$update wallets set available_balance = 999$$, 'permission denied');
select tests.expect_error($$insert into wallet_transactions (user_id, type, amount, available_after, pending_after)
  values (auth.uid(), 'adjustment_credit', 5, 5, 0)$$, 'permission denied');
select tests.expect_error($$insert into tasks (title, content_url, target_members, required_submissions)
  values ('Hack task', 'https://x.io', 1, 1)$$, 'row-level security');
select tests.expect_error($$select admin_dashboard_stats()$$, 'forbidden');
select tests.expect_error($$select process_due_distributions()$$, 'permission denied');
select tests.expect_error($$select claim_notifications()$$, 'permission denied');
update profiles set full_name = 'Member A Renamed' where id = auth.uid();
select tests.assert((select full_name from profiles where id = auth.uid()) = 'Member A Renamed', 'member edits own name');
update profiles set full_name = 'Not mine' where id = current_setting('t.b')::uuid;  -- silently filtered by RLS
reset role;
select tests.assert((select full_name from profiles where id = current_setting('t.b')::uuid) <> 'Not mine',
  'member cannot edit another profile');
select tests.assert(exists (select 1 from audit_logs where action = 'profile_self_update'), 'self edit audited');

-- ---------------------------------------------------------------------------
\echo '  · gradual distribution: 100 per batch, interval, pause/resume, no duplicates'
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
insert into tasks (title, description, content_url, campaign_name, reward_amount, target_members, required_submissions, created_by)
values ('Review the launch video', 'Watch and review', 'https://www.tiktok.com/@brand/video/1', 'Launch',
        1.00, 230, 200, auth.uid())
returning id \gset task_
select admin_set_distribution(:'task_id', 'start');
reset role;

set role service_role;
select process_due_distributions();
reset role;
select tests.assert((select assigned_count from tasks where id = :'task_id') = 100, 'batch 1 assigned 100');
select tests.assert((select next_batch_at from tasks where id = :'task_id') > now() + interval '4 minutes',
  'next batch scheduled ~5 minutes later');

set role service_role;
select process_due_distributions();   -- not due yet
reset role;
select tests.assert((select assigned_count from tasks where id = :'task_id') = 100, 'no batch before interval');

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_set_distribution(:'task_id', 'pause');
reset role;
update tasks set next_batch_at = now() - interval '1 second' where id = :'task_id';
set role service_role;
select process_due_distributions();
reset role;
select tests.assert((select assigned_count from tasks where id = :'task_id') = 100, 'paused distribution sends nothing');

set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_set_distribution(:'task_id', 'resume');
reset role;
set role service_role;
select process_due_distributions();
reset role;
select tests.assert((select assigned_count from tasks where id = :'task_id') = 200, 'batch 2 assigned 100');

update tasks set next_batch_at = now() - interval '1 second' where id = :'task_id';
set role service_role;
select process_due_distributions();
reset role;
select tests.assert((select assigned_count from tasks where id = :'task_id') = 230, 'last batch capped at target');
select tests.assert((select distribution_status from tasks where id = :'task_id') = 'completed', 'distribution completed at target');
select tests.assert((select count(*) from distribution_batches where task_id = :'task_id' and status = 'completed') = 3, '3 batches logged');
select tests.assert((select count(*) = count(distinct user_id) from task_assignments where task_id = :'task_id'),
  'no member received the task twice');
select tests.assert(not exists (select 1 from task_assignments where task_id = :'task_id'
   and user_id in (current_setting('t.susp')::uuid, current_setting('t.unverified')::uuid)),
  'suspended and unverified members excluded');
select tests.assert((select count(*) from notification_logs where event_type = 'task_assigned' and channel = 'in_app') = 230,
  'in-app notification per assignment');
select tests.assert((select count(*) from notification_logs where event_type = 'task_assigned' and channel = 'email') > 0,
  'email notifications queued for opted-in members');
select tests.assert((select count(*) from notification_logs where channel = 'whatsapp') = 0,
  'no WhatsApp while WhatsApp is disabled');

-- budget cap: 2.00 budget at 1.00 reward stops after 2 assignments
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
insert into tasks (title, content_url, reward_amount, target_members, required_submissions, budget)
values ('Budget capped task', 'https://example.com/v', 1.00, 50, 50, 2.00) returning id \gset budget_
select admin_set_distribution(:'budget_id', 'start');
reset role;
set role service_role;
select process_due_distributions();
reset role;
select tests.assert((select assigned_count from tasks where id = :'budget_id') = 2, 'budget caps distribution');
select tests.assert((select distribution_status from tasks where id = :'budget_id') = 'completed', 'budget completion');

-- make sure members A and B hold an assignment of the main task
insert into task_assignments (task_id, user_id)
select :'task_id', u from unnest(array[current_setting('t.a')::uuid, current_setting('t.b')::uuid]) u
on conflict do nothing;
select set_config('t.asg_a', (select id::text from task_assignments where task_id = :'task_id' and user_id = current_setting('t.a')::uuid), false);
select set_config('t.asg_b', (select id::text from task_assignments where task_id = :'task_id' and user_id = current_setting('t.b')::uuid), false);

-- ---------------------------------------------------------------------------
\echo '  · submissions, review, rewards (1 SAR), no double reward'
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select tests.assert((select count(*) from tasks) = 1, 'member sees only tasks assigned to them');
select tests.expect_error(format($$select submit_task(%L, true, 4::smallint, 5::smallint, 'short', 'Could be shorter overall', 4::smallint)$$,
  current_setting('t.asg_a')), 'check constraint');
select set_config('t.sub_a', submit_task(current_setting('t.asg_a')::uuid, true, 4::smallint, 5::smallint,
  'The opening scene was clear', 'The ending felt a bit rushed', 4::smallint, null)::text, false);
select tests.expect_error(format($$select submit_task(%L, true, 4::smallint, 5::smallint,
  'The opening scene was clear', 'The ending felt a bit rushed', 4::smallint)$$, current_setting('t.asg_a')), 'already_submitted');
select tests.assert((select pending_balance from wallets) = 1.00, 'pending balance +1 after submission');
select tests.expect_error(format($$select admin_review_submission(%L, 'accepted')$$, current_setting('t.sub_a')), 'forbidden');

select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select set_config('t.sub_b', submit_task(current_setting('t.asg_b')::uuid, false, 2::smallint, 2::smallint,
  'Music choice was good', 'Needs clearer subtitles', 2::smallint, 'n/a')::text, false);

-- reviewer accepts A, rejects B
select set_config('request.jwt.claim.sub', current_setting('t.rev'), false);
select admin_review_submission(current_setting('t.sub_a')::uuid, 'accepted', null);
select tests.expect_error(format($$select admin_review_submission(%L, 'accepted')$$, current_setting('t.sub_a')), 'already_reviewed');
select tests.expect_error(format($$select admin_review_submission(%L, 'rejected', '')$$, current_setting('t.sub_b')), 'check constraint|task_reviews');
select admin_review_submission(current_setting('t.sub_b')::uuid, 'rejected', 'Answers do not match the video');
select tests.expect_error(format($$select admin_update_withdrawal(gen_random_uuid(), 'paid')$$), 'forbidden');
reset role;

select tests.assert((select available_balance from wallets where user_id = current_setting('t.a')::uuid) = 1.00, 'A available = 1');
select tests.assert((select pending_balance   from wallets where user_id = current_setting('t.a')::uuid) = 0.00, 'A pending = 0');
select tests.assert((select total_earned      from wallets where user_id = current_setting('t.a')::uuid) = 1.00, 'A earned = 1');
select tests.assert((select reward_status from task_submissions where id = current_setting('t.sub_a')::uuid) = 'credited', 'reward credited');
select tests.assert((select count(*) from wallet_transactions where reference_id = current_setting('t.sub_a')::uuid
                     and type = 'reward_credited') = 1, 'exactly one credit');
select tests.expect_error(format($$select _post_wallet_tx(%L, 'reward_credited', 1, -1, 1, 0, 'task_submission', %L, 'dup')$$,
  current_setting('t.a'), current_setting('t.sub_a')), 'duplicate key|wallet_transactions_once_per_reference|pending_balance');
select tests.assert((select available_balance + pending_balance from wallets where user_id = current_setting('t.b')::uuid) = 0,
  'rejected submission adds nothing');
select tests.assert((select reward_status from task_submissions where id = current_setting('t.sub_b')::uuid) = 'rejected', 'B rejected');
select tests.expect_error($$update wallet_transactions set amount = 100$$, 'append-only');
select tests.expect_error($$delete from wallet_transactions$$, 'append-only');
select tests.expect_error($$delete from audit_logs$$, 'append-only');

-- manual credit mode
update platform_settings set auto_credit_on_approval = false;
insert into task_assignments (task_id, user_id) values (:'budget_id', current_setting('t.a')::uuid) on conflict do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select set_config('t.sub_a2', submit_task((select id from task_assignments where task_id = :'budget_id' and user_id = auth.uid()),
  true, 5::smallint, 5::smallint, 'Great pacing all through', 'Nothing major to improve', 5::smallint)::text, false);
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_review_submission(current_setting('t.sub_a2')::uuid, 'accepted');
reset role;
select tests.assert((select reward_status from task_submissions where id = current_setting('t.sub_a2')::uuid) = 'accepted', 'accepted, not yet credited');
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_credit_reward(current_setting('t.sub_a2')::uuid);
select tests.expect_error(format($$select admin_credit_reward(%L)$$, current_setting('t.sub_a2')), 'reward_not_creditable');
reset role;
update platform_settings set auto_credit_on_approval = true;
select tests.assert((select available_balance from wallets where user_id = current_setting('t.a')::uuid) = 2.00, 'A available = 2');

-- ---------------------------------------------------------------------------
\echo '  · withdrawals: 10 SAR minimum, hold, approve, pay with reference, reject refunds'
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select tests.expect_error($$select request_withdrawal(5, 'Bank', 'Member A', 'enc', '1234')$$, 'below_minimum_withdrawal');
select tests.expect_error($$select request_withdrawal(10, 'Bank', 'Member A', 'enc', '1234')$$, 'insufficient_balance');
select set_config('request.jwt.claim.sub', current_setting('t.rev'), false);
select tests.expect_error(format($$select admin_wallet_adjustment(%L, 8, true, 'Promo bonus')$$, current_setting('t.a')), 'forbidden');
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_wallet_adjustment(current_setting('t.a')::uuid, 8, true, 'Campaign bonus');
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select set_config('t.wd', request_withdrawal(10, 'Al Rajhi', 'Member A', 'v1:iv:tag:data', '1234')::text, false);
select tests.assert((select available_balance from wallets) = 0 and (select held_balance from wallets) = 10, 'amount held');
select tests.expect_error($$select request_withdrawal(10, 'Bank', 'Member A', 'enc', '1234')$$, 'insufficient_balance|withdrawal_already_open');
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select tests.expect_error(format($$select admin_update_withdrawal(%L, 'paid', null, 'TRX-1')$$, current_setting('t.wd')), 'invalid_transition');
select admin_update_withdrawal(current_setting('t.wd')::uuid, 'under_review');
select admin_update_withdrawal(current_setting('t.wd')::uuid, 'approved');
select tests.expect_error(format($$select admin_update_withdrawal(%L, 'paid', null, '')$$, current_setting('t.wd')), 'check constraint|withdrawal_requests');
select admin_update_withdrawal(current_setting('t.wd')::uuid, 'paid', null, 'TRX-2026-0001');
reset role;
select tests.assert((select held_balance from wallets where user_id = current_setting('t.a')::uuid) = 0, 'hold cleared');
select tests.assert((select total_withdrawn from wallets where user_id = current_setting('t.a')::uuid) = 10, 'withdrawn total');
select tests.assert((select payment_reference from withdrawal_requests where id = current_setting('t.wd')::uuid) = 'TRX-2026-0001', 'reference stored');

-- encrypted IBAN: not selectable by anyone through the API; managers reveal via audited RPC
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select tests.expect_error($$select iban_encrypted from withdrawal_requests$$, 'permission denied');
select tests.assert((select count(*) from withdrawal_requests) = 1, 'member reads own withdrawal (safe columns)');
select tests.expect_error(format($$select admin_reveal_bank_details(%L)$$, current_setting('t.wd')), 'forbidden');
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select tests.assert(admin_reveal_bank_details(current_setting('t.wd')::uuid) = 'v1:iv:tag:data', 'manager can reveal');
reset role;
select tests.assert(exists (select 1 from audit_logs where action = 'bank_details_viewed'), 'bank view audited');

-- reward locked after distribution
select tests.expect_error(format($$update tasks set reward_amount = 5 where id = %L$$, :'task_id'), 'reward_locked_after_distribution');

-- reject returns the money
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_wallet_adjustment(current_setting('t.b')::uuid, 12, true, 'Campaign bonus');
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select set_config('t.wd2', request_withdrawal(12, 'SNB', 'Member B', 'v1:iv:tag:data', 'ABCD')::text, false);
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_update_withdrawal(current_setting('t.wd2')::uuid, 'rejected', 'IBAN holder name mismatch');
reset role;
select tests.assert((select available_balance from wallets where user_id = current_setting('t.b')::uuid) = 12, 'rejected withdrawal refunded');
select tests.assert((select count(*) from notification_logs where event_type = 'withdrawal_updated' and channel = 'in_app') = 4,
  'withdrawal status notifications');

-- ---------------------------------------------------------------------------
\echo '  · TikTok username change with admin review + audit'
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select tests.expect_error($$select request_tiktok_change('@member.b')$$, 'tiktok_username_taken');
select request_tiktok_change('@member_a_new');
select tests.assert((select tiktok_username from profiles) = 'member_a', 'not applied before review');
select tests.assert(not is_tiktok_username_available('member_a_new'), 'pending name reserved');
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select admin_review_tiktok_change((select id from tiktok_change_requests where status = 'pending'), true, 'verified');
reset role;
select tests.assert((select tiktok_username from profiles where id = current_setting('t.a')::uuid) = 'member_a_new', 'change applied');
select tests.assert((select count(*) from audit_logs where action in ('tiktok_change_requested', 'tiktok_change_approved')) = 2,
  'change audited');

-- ---------------------------------------------------------------------------
\echo '  · member status & notification queue'
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.admin'), false);
select tests.expect_error(format($$select admin_set_member_status(%L, 'suspended', '')$$, current_setting('t.b')), 'reason_required');
select admin_set_member_status(current_setting('t.b')::uuid, 'suspended', 'Repeated copy-paste reviews');
select set_config('request.jwt.claim.sub', current_setting('t.b'), false);
select tests.expect_error($$select request_withdrawal(12, 'SNB', 'Member B', 'enc', 'ABCD')$$, 'account_not_active');
reset role;

set role service_role;
select count(*) as claimed from claim_notifications(10) \gset
reset role;
select tests.assert(:claimed = 10, 'worker claims 10 notifications');
select set_config('t.nid', (select id::text from notification_logs where status = 'processing' limit 1), false);
set role service_role;
select complete_notification(current_setting('t.nid')::uuid, 'failed', null, 'timeout');
reset role;
select tests.assert((select status from notification_logs where id = current_setting('t.nid')::uuid) = 'pending'
                and (select attempts from notification_logs where id = current_setting('t.nid')::uuid) = 1
                and (select next_attempt_at from notification_logs where id = current_setting('t.nid')::uuid) > now(),
  'failed send is retried with backoff');
update notification_logs set attempts = max_attempts where id = current_setting('t.nid')::uuid;
set role service_role;
select complete_notification(current_setting('t.nid')::uuid, 'failed', null, 'timeout');
reset role;
select tests.assert((select status from notification_logs where id = current_setting('t.nid')::uuid) = 'failed', 'gives up after max attempts');

-- permanent failure (e.g. template missing) is not retried
select set_config('t.nid2', (select id::text from notification_logs where status = 'processing' limit 1), false);
set role service_role;
select complete_notification(current_setting('t.nid2')::uuid, 'failed', null, 'template missing', true);
reset role;
select tests.assert((select status from notification_logs where id = current_setting('t.nid2')::uuid) = 'failed', 'permanent failure not retried');

-- reminders
update task_assignments set assigned_at = now() - interval '25 hours' where task_id = :'task_id';
set role service_role;
select enqueue_due_reminders() as reminders \gset
select enqueue_due_reminders() as reminders_again \gset
reset role;
select tests.assert(:reminders > 0 and :reminders_again = 0, 'reminders sent once');

-- phone verification is copied only when Auth confirmed the same number
update auth.users set phone = '966500000000', phone_confirmed_at = now() where id = current_setting('t.a')::uuid;
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.a'), false);
select tests.assert(sync_phone_verification(), 'phone verified when auth confirms same number');
update profiles set phone = '+966599999999' where id = auth.uid();
select tests.assert(not (select phone_verified from profiles where id = auth.uid()), 'changing phone resets verification');
select tests.assert(not sync_phone_verification(), 'different number is not verified');
reset role;

-- stats
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.rev'), false);
select tests.assert((admin_dashboard_stats() ->> 'submissions_accepted')::int = 2, 'dashboard stats');
reset role;

\echo '  ✓ all assertions passed'
