-- OPTIONAL: run the background jobs from inside Supabase instead of (or in addition to) Vercel Cron.
-- Enable the extensions first: Dashboard → Database → Extensions → pg_cron, pg_net.
-- Replace the URL and secret. Store the secret in Vault in production:
--   select vault.create_secret('<CRON_SECRET>', 'grow_cron_secret');

-- Every minute: call the app's worker (distribution + reminders + email/WhatsApp delivery)
select cron.schedule('grow-tick', '* * * * *', $$
  select net.http_get(
    url := 'https://YOUR-APP.vercel.app/api/cron/tick',
    headers := jsonb_build_object('Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'grow_cron_secret'))
  );
$$);

-- Alternative if the app is temporarily unreachable: distribution + reminders can run purely in SQL
-- (notifications stay queued until the app worker sends them).
-- select cron.schedule('grow-distribution-sql', '* * * * *', $$ select public.process_due_distributions(); select public.enqueue_due_reminders(); $$);

-- To remove: select cron.unschedule('grow-tick');
