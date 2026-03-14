-- ═══════════════════════════════════════════════════════════
-- Migration 005: Add end_date for recurring transaction ranges
--
-- Assumptions: existing transactions have been deleted and will
-- be re-entered via the app using the new one-record-per-series
-- model. No deduplication needed.
-- ═══════════════════════════════════════════════════════════

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS end_date date;
