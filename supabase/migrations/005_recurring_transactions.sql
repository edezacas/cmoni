-- ═══════════════════════════════════════════════════════════
-- Migration 005: Recurring transactions support
--
-- 1. Add end_date: optional end of a recurring series
-- 2. Add is_series: distinguishes series records (expand across
--    months) from point-in-time records (old model, one per month)
-- 3. Deduplicate recurring transactions: for each group sharing
--    the same (user_id, type, category_id, concept_id, concept,
--    amount, periodicity, periodicity_multiplier), keep the earliest
--    record (by date, then id) and delete the rest.
-- 4. Mark the surviving recurring records as is_series = true.
-- ═══════════════════════════════════════════════════════════

BEGIN;

-- ── Step 1: Add new columns ───────────────────────────────

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS end_date date;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS is_series boolean NOT NULL DEFAULT false;

-- ── Step 2: Deduplicate recurring transactions ────────────
-- Within each group that shares type, category, concept, amount
-- and periodicity (with multiplier), keep only the row with the
-- earliest date (lowest id as tiebreaker) and remove the rest.
-- One-off transactions (unico) are never deduplicated.

DELETE FROM public.transactions
WHERE id IN (
  SELECT id
  FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (
        PARTITION BY
          user_id,
          type,
          category_id,
          concept_id,
          concept,
          amount,
          periodicity,
          periodicity_multiplier
        ORDER BY date ASC, id ASC
      ) AS rn
    FROM public.transactions
    WHERE periodicity <> 'unico'
  ) ranked
  WHERE rn > 1
);

-- ── Step 3: Flag surviving recurring records as series ────

UPDATE public.transactions
SET is_series = true
WHERE periodicity <> 'unico';

COMMIT;
