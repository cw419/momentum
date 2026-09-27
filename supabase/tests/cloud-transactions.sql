INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
INSERT INTO chains (id, name, trigger, description, auxiliary_signal, auxiliary_completion_trigger, user_id)
VALUES ('10000000-0000-0000-0000-000000000001', 'Original', 'go', '', '', '', '00000000-0000-0000-0000-000000000001'),
       ('10000000-0000-0000-0000-000000000002', 'Other device', 'go', '', '', '', '00000000-0000-0000-0000-000000000001'),
       ('20000000-0000-0000-0000-000000000001', 'Other account', 'go', '', '', '', '00000000-0000-0000-0000-000000000002');
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
UPDATE chains SET total_completions = 8 WHERE id = '10000000-0000-0000-0000-000000000001';
SELECT apply_chain_changes('[{"id":"10000000-0000-0000-0000-000000000001","expected":{"name":"Original"},"patch":{"name":"Renamed"}}]');
DO $$ BEGIN
  ASSERT (SELECT total_completions = 8 AND name = 'Renamed' FROM chains WHERE id = '10000000-0000-0000-0000-000000000001');
  ASSERT (SELECT count(*) = 2 FROM chains), 'Unsubmitted chain must survive';
  BEGIN
    PERFORM apply_chain_changes('[{"id":"10000000-0000-0000-0000-000000000002","expected":{"name":"Other device"},"patch":{"name":"Partial"}}, {"id":"10000000-0000-0000-0000-000000000001","expected":{"name":"Original"},"patch":{"name":"Conflicting"}}]');
    RAISE EXCEPTION 'Conflict must reject';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  ASSERT (SELECT name = 'Other device' FROM chains WHERE id = '10000000-0000-0000-0000-000000000002'), 'Whole batch must roll back';
  BEGIN
    PERFORM apply_chain_changes('[{"id":"20000000-0000-0000-0000-000000000001","expected":{},"patch":{"name":"Forbidden"}}]');
    RAISE EXCEPTION 'Cross-account edit allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Chain no longer available' THEN RAISE; END IF;
  END;
END $$;
-- Hydrated timestamps with different textual offsets compare as timestamptz values.
UPDATE chains SET goal_completed_at = '2026-09-01T00:00:00Z' WHERE id = '10000000-0000-0000-0000-000000000001';
SELECT apply_chain_changes('[{"id":"10000000-0000-0000-0000-000000000001","expected":{"goal_completed_at":"2026-09-01T00:00:00.000Z"},"patch":{"goal_completed_at":null}}]');
-- New child/parent rows may arrive in either order and share one INSERT statement.
DO $$ DECLARE template jsonb; BEGIN
  SELECT to_jsonb(c) INTO template FROM chains c WHERE id = '10000000-0000-0000-0000-000000000001';
  PERFORM apply_chain_changes(jsonb_build_array(
    jsonb_build_object('id', '40000000-0000-0000-0000-000000000002', 'create', template || '{"name":"Child","parent_id":"40000000-0000-0000-0000-000000000001"}'::jsonb),
    jsonb_build_object('id', '40000000-0000-0000-0000-000000000001', 'create', template || '{"name":"Parent","type":"group","time_limit_hours":24}'::jsonb)
  ));
  ASSERT (SELECT parent_id = '40000000-0000-0000-0000-000000000001' FROM chains WHERE id = '40000000-0000-0000-0000-000000000002');
  BEGIN
    PERFORM apply_chain_changes(jsonb_build_array(jsonb_build_object(
      'id', '40000000-0000-0000-0000-000000000003',
      'create', template || '{"parent_id":"20000000-0000-0000-0000-000000000001"}'::jsonb
    )));
    RAISE EXCEPTION 'Cross-account parent allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Parent chain no longer available' THEN RAISE; END IF;
  END;
  ASSERT NOT EXISTS (SELECT 1 FROM chains WHERE id = '40000000-0000-0000-0000-000000000003');
  UPDATE chains SET deleted_at = now() WHERE id = '40000000-0000-0000-0000-000000000002';
  BEGIN
    PERFORM apply_chain_changes('[{"id":"40000000-0000-0000-0000-000000000002","expected":{"name":"Child"},"patch":{"name":"Resurrected"}}]');
    RAISE EXCEPTION 'Deleted row edit allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Chain no longer available' THEN RAISE; END IF;
  END;
END $$;
-- A late interruption is settled as the server's overdue success, and retries never settle twice.
INSERT INTO active_sessions (id, chain_id, user_id, started_at, duration)
VALUES ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', now() - interval '2 hours', 25);
DO $$ BEGIN
  BEGIN
    PERFORM apply_chain_changes('[{"id":"10000000-0000-0000-0000-000000000001","expected":{"duration":25},"patch":{"duration":30}}]');
    RAISE EXCEPTION 'Active session timer edit allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Finish the active session before changing its timer or group' THEN RAISE; END IF;
  END;
END $$;
DO $$ DECLARE first_result jsonb; replay jsonb; BEGIN
  first_result := finish_focus_session_with_result('30000000-0000-0000-0000-000000000001', false);
  replay := finish_focus_session_with_result('30000000-0000-0000-0000-000000000001', false);
  ASSERT (first_result->>'newly_completed')::boolean;
  ASSERT (first_result->'record'->>'was_successful')::boolean;
  ASSERT NOT (replay->>'newly_completed')::boolean;
  ASSERT (SELECT count(*) = 1 FROM completion_history);
  ASSERT (SELECT total_completions = 9 FROM chains WHERE id = '10000000-0000-0000-0000-000000000001');
  ASSERT NOT EXISTS (SELECT 1 FROM active_sessions);
END $$;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
DO $$ BEGIN
  BEGIN
    PERFORM finish_focus_session_with_result('30000000-0000-0000-0000-000000000001', true);
    RAISE EXCEPTION 'Cross-account settlement allowed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Session does not belong to this account' THEN RAISE; END IF;
  END;
END $$;
SELECT 'Cloud transaction assertions passed' AS result;
