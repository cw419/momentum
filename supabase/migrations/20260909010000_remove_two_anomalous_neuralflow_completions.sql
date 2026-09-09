-- Remove the two September 8 records produced by the cross-client session bug.
-- Abort instead of deleting anything if the exact reviewed target set changed.
DO $$
DECLARE
  target_ids uuid[];
  target_chain_id uuid;
  target_user_id uuid;
  target_count integer;
  distinct_chain_count integer;
  distinct_user_count integer;
BEGIN
  SELECT
    array_agg(h.id),
    min(h.chain_id::text)::uuid,
    min(h.user_id::text)::uuid,
    count(*),
    count(DISTINCT h.chain_id),
    count(DISTINCT h.user_id)
  INTO
    target_ids,
    target_chain_id,
    target_user_id,
    target_count,
    distinct_chain_count,
    distinct_user_count
  FROM public.completion_history h
  JOIN public.chains c ON c.id = h.chain_id AND c.user_id = h.user_id
  WHERE c.name = 'neuralflow项目'
    AND h.was_successful
    AND round(extract(epoch FROM (h.completed_at - h.started_at)) / 60)
      IN (750, 1258)
    AND h.completed_at >= '2026-09-08T00:00:00-04:00'::timestamptz
    AND h.completed_at < '2026-09-09T00:00:00-04:00'::timestamptz;

  IF target_count <> 2 OR distinct_chain_count <> 1 OR distinct_user_count <> 1 THEN
    RAISE EXCEPTION
      'Expected exactly two anomalous records for one account and chain; found %, % chains, % users',
      target_count, distinct_chain_count, distinct_user_count;
  END IF;

  DELETE FROM public.completion_history WHERE id = ANY(target_ids);

  UPDATE public.chains
  SET
    total_completions = greatest(0, total_completions - target_count),
    current_streak = greatest(0, current_streak - target_count),
    last_completed_at = (
      SELECT max(h.completed_at)
      FROM public.completion_history h
      WHERE h.chain_id = target_chain_id
        AND h.user_id = target_user_id
        AND h.was_successful
    )
  WHERE id = target_chain_id AND user_id = target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target chain disappeared during cleanup';
  END IF;
END;
$$;
