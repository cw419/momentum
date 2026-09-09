-- The server owns session settlement. No client needs to remain open.
CREATE SCHEMA IF NOT EXISTS momentum_private;
REVOKE ALL ON SCHEMA momentum_private FROM PUBLIC, anon, authenticated;

ALTER TABLE public.active_sessions
  ADD COLUMN IF NOT EXISTS auto_resume_at timestamptz,
  ADD COLUMN IF NOT EXISTS auto_complete_at timestamptz;
ALTER TABLE public.completion_history ADD COLUMN IF NOT EXISTS session_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS completion_history_session_identity
  ON public.completion_history(session_id) WHERE session_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.account_preferences (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key text NOT NULL,
  value text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
ALTER TABLE public.account_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own preferences" ON public.account_preferences;
CREATE POLICY "Users manage own preferences" ON public.account_preferences
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.account_preferences TO authenticated;

CREATE OR REPLACE FUNCTION momentum_private.guard_session()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text, 0));
  IF EXISTS (SELECT 1 FROM completion_history h WHERE h.user_id = NEW.user_id
    AND (h.session_id = NEW.id OR (h.chain_id = NEW.chain_id AND h.started_at = NEW.started_at))) THEN
    RAISE EXCEPTION 'This session has already finished';
  END IF;
  IF TG_OP = 'INSERT' AND EXISTS (SELECT 1 FROM active_sessions s
    WHERE s.user_id = NEW.user_id AND s.id <> NEW.id) THEN
    RAISE EXCEPTION 'Another session is already active. Refresh before starting a task.';
  END IF;
  IF NOT NEW.is_paused THEN NEW.auto_resume_at := NULL; END IF;
  IF NEW.duration > 0 AND NOT coalesce(NEW.is_forward_timer, false) AND NOT NEW.is_paused THEN
    NEW.auto_complete_at := NEW.started_at + (NEW.total_paused_time * interval '1 millisecond')
      + ((NEW.duration + 30) * interval '1 minute');
  ELSE
    NEW.auto_complete_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS momentum_session_deadline ON public.active_sessions;
CREATE TRIGGER momentum_session_deadline BEFORE INSERT OR UPDATE ON public.active_sessions
  FOR EACH ROW EXECUTE FUNCTION momentum_private.guard_session();
-- Backfill only unfinished sessions; preserve legacy rows until reconciled.
UPDATE public.active_sessions s SET auto_complete_at = s.started_at
  + s.total_paused_time * interval '1 millisecond' + (s.duration + 30) * interval '1 minute'
WHERE s.duration > 0 AND NOT s.is_paused AND NOT coalesce(s.is_forward_timer, false)
  AND NOT EXISTS (SELECT 1 FROM public.completion_history h WHERE h.user_id = s.user_id
    AND h.chain_id = s.chain_id AND h.started_at = s.started_at);

CREATE OR REPLACE FUNCTION momentum_private.finish_session(
  target_session uuid, successful boolean, completion_description text, completion_notes text,
  automatic boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  s active_sessions%ROWTYPE;
  c chains%ROWTYPE;
  completed timestamptz;
  focused integer;
  history_id uuid;
  bet record;
  leaf_ids uuid[];
BEGIN
  SELECT * INTO s FROM active_sessions WHERE id = target_session;
  IF NOT FOUND THEN RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(s.user_id::text, 0));
  SELECT * INTO s FROM active_sessions WHERE id = target_session FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF automatic AND (s.auto_complete_at IS NULL OR s.auto_complete_at > now()) THEN RETURN; END IF;
  SELECT * INTO c FROM chains WHERE id = s.chain_id AND user_id = s.user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session chain missing'; END IF;
  SELECT id INTO history_id FROM completion_history WHERE user_id = s.user_id
    AND (session_id = s.id OR (chain_id = s.chain_id AND started_at = s.started_at)) LIMIT 1;
  IF history_id IS NOT NULL THEN
    DELETE FROM active_sessions WHERE id = s.id;
    RETURN;
  END IF;
  -- An overdue manual confirmation uses the same timestamp/outcome as cron.
  IF s.auto_complete_at IS NOT NULL AND s.auto_complete_at <= now() THEN
    completed := s.auto_complete_at;
    successful := true;
  ELSE completed := now(); END IF;
  focused := CASE WHEN s.duration > 0 AND NOT coalesce(s.is_forward_timer, false) THEN s.duration
    ELSE greatest(0, ceil(extract(epoch FROM (coalesce(s.paused_at, completed) - s.started_at)) / 60
      - s.total_paused_time / 60000.0)::integer) END;
  INSERT INTO completion_history (session_id, chain_id, user_id, started_at, completed_at,
    duration, was_successful, actual_duration, is_forward_timed, description, notes, reason_for_failure)
  VALUES (s.id, s.chain_id, s.user_id, s.started_at, completed, s.duration, successful,
    focused, coalesce(s.is_forward_timer, false) OR s.duration = 0,
    completion_description, completion_notes, CASE WHEN NOT successful THEN completion_notes END)
  RETURNING id INTO history_id;
  UPDATE chains SET current_streak = CASE WHEN successful THEN current_streak + 1 ELSE 0 END,
    total_completions = total_completions + CASE WHEN successful THEN 1 ELSE 0 END,
    total_failures = total_failures + CASE WHEN successful THEN 0 ELSE 1 END,
    last_completed_at = CASE WHEN successful THEN completed ELSE last_completed_at END
  WHERE id = c.id AND user_id = s.user_id;

  IF c.parent_id IS NOT NULL THEN
    WITH RECURSIVE descendants AS (
      SELECT id, type, current_streak, task_repeat_count FROM chains WHERE parent_id = c.parent_id AND user_id = s.user_id AND deleted_at IS NULL
      UNION
      SELECT n.id, n.type, n.current_streak, n.task_repeat_count FROM chains n JOIN descendants d ON n.parent_id = d.id
      WHERE d.type = 'group' AND n.user_id = s.user_id AND n.deleted_at IS NULL
    ) SELECT array_agg(id) FILTER (WHERE type <> 'group') INTO leaf_ids FROM descendants;
    IF successful AND NOT EXISTS (SELECT 1 FROM chains WHERE id = ANY(leaf_ids)
      AND current_streak < greatest(1, coalesce(task_repeat_count, 1))) THEN
      UPDATE chains SET current_streak = current_streak + 1, total_completions = total_completions + 1,
        last_completed_at = completed WHERE id = c.parent_id AND type = 'group' AND user_id = s.user_id;
      UPDATE chains SET current_streak = 0 WHERE id = ANY(leaf_ids) AND user_id = s.user_id;
    ELSIF NOT successful THEN
      UPDATE chains SET current_streak = 0, total_failures = total_failures + 1
        WHERE id = c.parent_id AND type = 'group' AND user_id = s.user_id;
    END IF;
  END IF;
  IF successful THEN
    UPDATE daily_plans p SET items = (
      SELECT coalesce(jsonb_agg(CASE WHEN item->>'id' = s.daily_plan_item_id::text
        THEN item || jsonb_build_object('status', 'completed', 'completedAt', completed, 'completionHistoryId', history_id)
        ELSE item END ORDER BY ordinal), '[]'::jsonb)
      FROM jsonb_array_elements(p.items) WITH ORDINALITY AS entries(item, ordinal)
    ) WHERE p.user_id = s.user_id;
  END IF;
  FOR bet IN SELECT id FROM task_bets WHERE session_id = s.id AND bet_status = 'pending' FOR UPDATE LOOP
    PERFORM settle_task_bet(bet.id, successful, completion_notes);
  END LOOP;
  DELETE FROM active_sessions WHERE id = s.id;
END;
$$;
REVOKE ALL ON FUNCTION momentum_private.finish_session(uuid, boolean, text, text, boolean) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.finish_focus_session(
  target_session uuid, successful boolean DEFAULT true,
  completion_description text DEFAULT NULL, completion_notes text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF EXISTS (SELECT 1 FROM active_sessions WHERE id = target_session AND user_id <> auth.uid())
    OR EXISTS (SELECT 1 FROM completion_history WHERE session_id = target_session AND user_id <> auth.uid()) THEN
    RAISE EXCEPTION 'Session does not belong to this account';
  END IF;
  PERFORM momentum_private.finish_session(target_session, successful, completion_description, completion_notes, false);
END;
$$;
REVOKE ALL ON FUNCTION public.finish_focus_session(uuid, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_focus_session(uuid, boolean, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.schedule_focus_resume(target_session uuid, resume_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  UPDATE active_sessions SET auto_resume_at = resume_at
    WHERE id = target_session AND user_id = auth.uid() AND is_paused;
  IF NOT FOUND THEN RAISE EXCEPTION 'Paused session not found'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.schedule_focus_resume(uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.schedule_focus_resume(uuid, timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION momentum_private.process_due_sessions()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE s record;
BEGIN
  FOR s IN SELECT id FROM active_sessions WHERE
    (is_paused AND auto_resume_at <= now()) OR auto_complete_at <= now()
  LOOP
    BEGIN
      UPDATE active_sessions SET total_paused_time = total_paused_time +
        greatest(0, extract(epoch FROM (auto_resume_at - paused_at)) * 1000),
        is_paused = false, paused_at = NULL, auto_resume_at = NULL
      WHERE id = s.id AND is_paused AND auto_resume_at <= now();
      PERFORM momentum_private.finish_session(s.id, true, NULL, NULL, true);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Auto completion failed for session %: %', s.id, SQLERRM;
    END;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION momentum_private.process_due_sessions() FROM PUBLIC, anon, authenticated;

-- Fail visibly if the platform does not support cron; never silently skip it.
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job
WHERE jobname = 'momentum-complete-due-sessions';
SELECT cron.schedule('momentum-complete-due-sessions', '* * * * *',
  'SELECT momentum_private.process_due_sessions()');

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['chains','active_sessions','completion_history','daily_plans','scheduled_sessions',
    'rsip_nodes','rsip_meta','rsip_groups','rsip_policy_library','rsip_run_history','rsip_task_links',
    'rsip_execution_records','account_preferences','user_settings'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t); END IF;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.write_account_preference(preference_key text, preference_value text, previous_value text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE current_value text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text || preference_key, 1));
  SELECT value INTO current_value FROM account_preferences WHERE user_id = auth.uid() AND key = preference_key;
  IF current_value IS DISTINCT FROM previous_value THEN RAISE EXCEPTION 'Preference changed on another device. Refresh and retry.'; END IF;
  INSERT INTO account_preferences(user_id, key, value) VALUES(auth.uid(), preference_key, preference_value)
    ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.write_account_preference(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.write_account_preference(text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.change_focus_pause(target_session uuid, paused boolean, resume_after_seconds integer DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE s active_sessions%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  SELECT * INTO s FROM active_sessions WHERE id = target_session AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session is no longer active. Refresh.'; END IF;
  IF s.auto_complete_at <= now() THEN
    PERFORM momentum_private.finish_session(s.id, true, NULL, NULL, true);
    RETURN;
  END IF;
  IF s.is_paused = paused THEN RETURN; END IF;
  UPDATE active_sessions SET is_paused = paused,
    paused_at = CASE WHEN paused THEN now() ELSE NULL END,
    auto_resume_at = CASE WHEN paused AND resume_after_seconds > 0 THEN now() + resume_after_seconds * interval '1 second' ELSE NULL END,
    total_paused_time = total_paused_time + CASE WHEN NOT paused THEN
      greatest(0, extract(epoch FROM (least(now(), coalesce(s.auto_resume_at, now())) - s.paused_at)) * 1000) ELSE 0 END
  WHERE id = s.id;
END;
$$;
REVOKE ALL ON FUNCTION public.change_focus_pause(uuid, boolean, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_focus_pause(uuid, boolean, integer) TO authenticated;
