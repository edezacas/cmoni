-- ═══════════════════════════════════════════════════════════
-- Migration 004: Deduplicate concepts and fix transactions
-- Strategy: keep the lowest id per (user_id, name), remap the rest
-- ═══════════════════════════════════════════════════════════

BEGIN;

-- Step 1: Build a mapping from duplicate concept ids to the canonical (lowest) id
-- A concept is a duplicate when another row exists with the same user_id and name but lower id
WITH canonical AS (
  SELECT
    id,
    user_id,
    name,
    MIN(id) OVER (PARTITION BY user_id, name) AS canonical_id
  FROM public.concepts
),
duplicates AS (
  SELECT id, canonical_id
  FROM canonical
  WHERE id <> canonical_id
)

-- Step 2: Remap transactions pointing to a duplicate concept_id
UPDATE public.transactions t
SET concept_id = d.canonical_id
FROM duplicates d
WHERE t.concept_id = d.id;

-- Step 3: Delete the duplicate concept rows (now unreferenced)
DELETE FROM public.concepts
WHERE id IN (
  SELECT c.id
  FROM public.concepts c
  WHERE EXISTS (
    SELECT 1
    FROM public.concepts c2
    WHERE c2.user_id = c.user_id
      AND c2.name    = c.name
      AND c2.id      < c.id
  )
);

-- Step 4: Add a unique constraint to prevent future duplicates per user
ALTER TABLE public.concepts
  ADD CONSTRAINT concepts_user_name_unique UNIQUE (user_id, name);

COMMIT;
