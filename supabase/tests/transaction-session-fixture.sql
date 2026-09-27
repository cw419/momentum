ALTER TABLE active_sessions ADD COLUMN is_forward_timer boolean DEFAULT false;
ALTER TABLE completion_history
  ADD COLUMN actual_duration integer,
  ADD COLUMN is_forward_timed boolean,
  ADD COLUMN description text,
  ADD COLUMN notes text;
-- No bets are seeded; the real financial settlement migrations have their own suite.
CREATE TABLE task_bets (id uuid PRIMARY KEY, session_id uuid, bet_status text);
CREATE FUNCTION settle_task_bet(uuid, boolean, text) RETURNS void LANGUAGE sql AS $$ SELECT $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
