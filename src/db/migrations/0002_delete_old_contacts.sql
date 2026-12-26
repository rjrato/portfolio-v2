-- A política de privacidade promete guardar as mensagens até 12 meses.
-- Todos os dias, às 03:17 UTC, apaga definitivamente as mais antigas.
CREATE EXTENSION IF NOT EXISTS pg_cron;
--> statement-breakpoint
SELECT cron.schedule(
  'delete-old-contacts',
  '17 3 * * *',
  $$DELETE FROM public.contacts WHERE created_at < now() - interval '12 months'$$
);
