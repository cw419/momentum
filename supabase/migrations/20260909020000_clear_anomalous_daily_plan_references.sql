-- The deleted duplicate completions were also referenced by daily-plan JSON.
-- Clear those exact references so the compatibility timeline cannot recreate
-- either deleted event.
UPDATE public.daily_plans p
SET items = (
  SELECT coalesce(
    jsonb_agg(
      CASE
        WHEN item->>'completionHistoryId' IN (
          '08ace516-d1e9-4f81-92ea-d6a512abb4c5',
          'a5254c6c-ea3b-4aaf-881f-83fd2e041473'
        )
        THEN (item - 'completionHistoryId' - 'startedAt' - 'completedAt')
          || jsonb_build_object('status', 'incomplete')
        ELSE item
      END
      ORDER BY ordinal
    ),
    '[]'::jsonb
  )
  FROM jsonb_array_elements(p.items) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE EXISTS (
  SELECT 1
  FROM jsonb_array_elements(p.items) AS entries(item)
  WHERE item->>'completionHistoryId' IN (
    '08ace516-d1e9-4f81-92ea-d6a512abb4c5',
    'a5254c6c-ea3b-4aaf-881f-83fd2e041473'
  )
);
