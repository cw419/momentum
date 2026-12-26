-- Update auto-completion deadlines:
-- - Fixed-duration sessions: planned duration + 15 minutes
-- - Durationless / forward-timed sessions: 120 minutes (2 hours)
-- Also align manual early-completion actual_duration with elapsed active minutes.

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
  IF NEW.is_paused THEN
    NEW.auto_complete_at := NULL;
  ELSIF NEW.duration > 0 AND NOT coalesce(NEW.is_forward_timer, false) THEN
    NEW.auto_complete_at := NEW.started_at + (NEW.total_paused_time * interval '1 millisecond')
      + ((NEW.duration + 15) * interval '1 minute');
  ELSE
    NEW.auto_complete_at := NEW.started_at + (NEW.total_paused_time * interval '1 millisecond')
      + interval '120 minutes';
  END IF;
  RETURN NEW;
END;
$$;

-- Recompute auto_complete_at for currently active, unpaused sessions.
UPDATE public.active_sessions s
SET auto_complete_at = CASE
  WHEN s.duration > 0 AND NOT coalesce(s.is_forward_timer, false) THEN
    s.started_at + (s.total_paused_time * interval '1 millisecond')
      + ((s.duration + 15) * interval '1 minute')
  ELSE
    s.started_at + (s.total_paused_time * interval '1 millisecond')
      + interval '120 minutes'
END
WHERE NOT s.is_paused
  AND NOT EXISTS (
    SELECT 1 FROM public.completion_history h
    WHERE h.user_id = s.user_id
      AND (h.session_id = s.id OR (h.chain_id = s.chain_id AND h.started_at = s.started_at))
  );

CREATE OR REPLACE FUNCTION momentum_private.finish_session(
  target_session uuid, successful boolean, completion_description text, completion_notes text,
  automatic boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  s active_sessions%ROWTYPE;
  c chains%ROWTYPE;
  completed timestamptz;
  elapsed_minutes integer;
  focused integer;
  is_overdue boolean;
  is_fixed boolean;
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

  is_overdue := s.auto_complete_at IS NOT NULL AND s.auto_complete_at <= now();
  is_fixed := s.duration > 0 AND NOT coalesce(s.is_forward_timer, false);

  IF is_overdue THEN
    completed := s.auto_complete_at;
    successful := true;
    focused := CASE WHEN is_fixed THEN s.duration ELSE 120 END;
  ELSE
    completed := now();
    elapsed_minutes := greatest(
      0,
      ceil(
        extract(epoch FROM (coalesce(s.paused_at, completed) - s.started_at)) / 60.0
        - s.total_paused_time / 60000.0
      )::integer
    );
    IF elapsed_minutes > 0 THEN
      focused := CASE
        WHEN is_fixed THEN least(s.duration, elapsed_minutes)
        ELSE least(120, elapsed_minutes)
      END;
    ELSE
      focused := 0;
    END IF;
  END IF;

  INSERT INTO completion_history (session_id, chain_id, user_id, started_at, completed_at,
    duration, was_successful, actual_duration, is_forward_timed, description, notes, reason_for_failure)
  VALUES (s.id, s.chain_id, s.user_id, s.started_at, completed, s.duration, successful,
    focused, NOT is_fixed,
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
