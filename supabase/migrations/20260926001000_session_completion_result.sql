-- Return the committed outcome so clients never infer success from the clicked button.
CREATE OR REPLACE FUNCTION public.finish_focus_session_with_result(
  target_session uuid, successful boolean,
  completion_description text DEFAULT NULL, completion_notes text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_previous_history uuid;
  v_parent uuid;
  v_group_completions integer;
  v_completed_group uuid;
  v_record public.completion_history%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  SELECT id INTO v_previous_history FROM completion_history
    WHERE session_id = target_session AND user_id = v_user;
  SELECT c.parent_id, g.total_completions INTO v_parent, v_group_completions
    FROM active_sessions s JOIN chains c ON c.id = s.chain_id
    LEFT JOIN chains g ON g.id = c.parent_id AND g.type = 'group'
    WHERE s.id = target_session AND s.user_id = v_user;
  PERFORM public.finish_focus_session(target_session, successful, completion_description, completion_notes);
  SELECT * INTO v_record FROM completion_history WHERE session_id = target_session AND user_id = v_user;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM chains WHERE id = v_parent AND user_id = v_user
             AND total_completions > v_group_completions) THEN
    v_completed_group := v_parent;
  END IF;
  RETURN jsonb_build_object('record', to_jsonb(v_record),
    'newly_completed', v_previous_history IS NULL,
    'completed_group_id', v_completed_group);
END;
$$;
REVOKE ALL ON FUNCTION public.finish_focus_session_with_result(uuid, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_focus_session_with_result(uuid, boolean, text, text) TO authenticated;
