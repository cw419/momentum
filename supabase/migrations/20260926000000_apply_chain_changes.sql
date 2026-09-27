-- Edits carry only the fields the user changed. All rows in a command commit together.
CREATE OR REPLACE FUNCTION public.apply_chain_changes(changes jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_change jsonb;
  v_current public.chains%ROWTYPE;
  v_next public.chains%ROWTYPE;
  v_expected public.chains%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF jsonb_typeof(changes) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'changes must be an array';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  INSERT INTO public.chains ("id", "user_id", "created_at", "deleted_at", "name", "task_direction", "goal_completed_at", "parent_id", "type", "sort_order", "trigger", "duration", "description", "current_streak", "auxiliary_streak", "total_completions", "total_failures", "auxiliary_failures", "exceptions", "auxiliary_exceptions", "auxiliary_signal", "auxiliary_duration", "auxiliary_completion_trigger", "last_completed_at", "is_durationless", "minimum_duration", "is_task_group", "task_repeat_count", "group_repeat_count", "time_limit_hours", "time_limit_exceptions", "group_started_at", "group_expires_at")
    SELECT created."id", created."user_id", created."created_at", created."deleted_at", created."name", created."task_direction", created."goal_completed_at", created."parent_id", created."type", created."sort_order", created."trigger", created."duration", created."description", created."current_streak", created."auxiliary_streak", created."total_completions", created."total_failures", created."auxiliary_failures", created."exceptions", created."auxiliary_exceptions", created."auxiliary_signal", created."auxiliary_duration", created."auxiliary_completion_trigger", created."last_completed_at", created."is_durationless", created."minimum_duration", created."is_task_group", created."task_repeat_count", created."group_repeat_count", created."time_limit_hours", created."time_limit_exceptions", created."group_started_at", created."group_expires_at"
    FROM jsonb_populate_recordset(NULL::public.chains, (
      SELECT coalesce(jsonb_agg((value->'create') ||
        jsonb_build_object('id', value->>'id', 'user_id', v_user)), '[]'::jsonb)
      FROM jsonb_array_elements(changes) WHERE value ? 'create'
    )) AS created;
  IF EXISTS (
    SELECT 1 FROM public.chains c
    JOIN jsonb_array_elements(changes) AS request ON c.id = (request->>'id')::uuid
    WHERE request ? 'create' AND c.user_id = v_user AND c.parent_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.chains p
                      WHERE p.id = c.parent_id AND p.user_id = v_user AND p.deleted_at IS NULL)
  ) THEN RAISE EXCEPTION 'Parent chain no longer available'; END IF;
  FOR v_change IN SELECT value FROM jsonb_array_elements(changes) WHERE NOT value ? 'create' LOOP
      IF jsonb_typeof(v_change->'patch') IS DISTINCT FROM 'object'
         OR jsonb_typeof(v_change->'expected') IS DISTINCT FROM 'object'
         OR EXISTS (SELECT 1 FROM jsonb_object_keys(v_change->'patch') AS keys(key)
                    WHERE key <> ALL(ARRAY['name', 'task_direction', 'goal_completed_at', 'parent_id', 'type', 'sort_order', 'trigger', 'duration', 'description', 'current_streak', 'auxiliary_streak', 'total_completions', 'total_failures', 'auxiliary_failures', 'exceptions', 'auxiliary_exceptions', 'auxiliary_signal', 'auxiliary_duration', 'auxiliary_completion_trigger', 'last_completed_at', 'is_durationless', 'minimum_duration', 'is_task_group', 'task_repeat_count', 'group_repeat_count', 'time_limit_hours', 'time_limit_exceptions', 'group_started_at', 'group_expires_at'])) THEN
        RAISE EXCEPTION 'Invalid chain patch';
      END IF;
      SELECT * INTO v_current FROM public.chains
        WHERE id = (v_change->>'id')::uuid AND user_id = v_user FOR UPDATE;
      IF NOT FOUND OR v_current.deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'Chain no longer available';
      END IF;
      v_expected := jsonb_populate_record(v_current, v_change->'expected');
      v_next := jsonb_populate_record(v_current, v_change->'patch');
      IF v_next.parent_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM chains WHERE id = v_next.parent_id AND user_id = v_user AND deleted_at IS NULL
      ) THEN RAISE EXCEPTION 'Parent chain no longer available'; END IF;
      IF (v_change->'patch') ?| ARRAY['type', 'duration', 'is_durationless', 'minimum_duration', 'parent_id']
         AND EXISTS (SELECT 1 FROM active_sessions WHERE chain_id = v_current.id AND user_id = v_user) THEN
        RAISE EXCEPTION 'Finish the active session before changing its timer or group';
      END IF;
      -- Repeating an already-applied command is harmless, but a different concurrent edit conflicts.
      IF v_expected IS DISTINCT FROM v_current AND v_next IS DISTINCT FROM v_current THEN
        RAISE EXCEPTION 'Chain changed. Refresh before saving.' USING ERRCODE = '40001';
      END IF;
      UPDATE public.chains SET
      "name" = v_next."name",
      "task_direction" = v_next."task_direction",
      "goal_completed_at" = v_next."goal_completed_at",
      "parent_id" = v_next."parent_id",
      "type" = v_next."type",
      "sort_order" = v_next."sort_order",
      "trigger" = v_next."trigger",
      "duration" = v_next."duration",
      "description" = v_next."description",
      "current_streak" = v_next."current_streak",
      "auxiliary_streak" = v_next."auxiliary_streak",
      "total_completions" = v_next."total_completions",
      "total_failures" = v_next."total_failures",
      "auxiliary_failures" = v_next."auxiliary_failures",
      "exceptions" = v_next."exceptions",
      "auxiliary_exceptions" = v_next."auxiliary_exceptions",
      "auxiliary_signal" = v_next."auxiliary_signal",
      "auxiliary_duration" = v_next."auxiliary_duration",
      "auxiliary_completion_trigger" = v_next."auxiliary_completion_trigger",
      "last_completed_at" = v_next."last_completed_at",
      "is_durationless" = v_next."is_durationless",
      "minimum_duration" = v_next."minimum_duration",
      "is_task_group" = v_next."is_task_group",
      "task_repeat_count" = v_next."task_repeat_count",
      "group_repeat_count" = v_next."group_repeat_count",
      "time_limit_hours" = v_next."time_limit_hours",
      "time_limit_exceptions" = v_next."time_limit_exceptions",
      "group_started_at" = v_next."group_started_at",
      "group_expires_at" = v_next."group_expires_at"
      WHERE id = v_current.id AND user_id = v_user;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_chain_changes(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_chain_changes(jsonb) TO authenticated;
