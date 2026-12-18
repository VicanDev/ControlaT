-- =====================================================
-- CONTROLAT - NUCLEAR OPTION (v3.0)
-- Migration: 20260216010000_nuclear_fix.sql
-- Purpose: Force-Sync and Clean all Bank Debt discrepancies.
-- =====================================================

-- 1. DELETE GHOSTS (Re-run Smart Zombie Killer logic)
DELETE FROM public.debts
WHERE is_bank_debt = TRUE
AND (
    account_id IS NULL 
    OR 
    account_id NOT IN (SELECT id FROM public.accounts WHERE type = 'credit')
);

-- 2. FORCE SYNC REMAINING BANK DEBTS
-- Bank Debts are mirrors. They should EXACTLY match the account balance.
-- Paid Amount on a Bank Debt is conceptual (it's handled by account transactions), so it should be 0.
-- Total Amount IS the balance.

UPDATE public.debts d
SET 
  total_amount = a.balance,
  paid_amount = 0, -- Reset paid amount to avoid double counting confusion
  status = CASE WHEN a.balance <= 0 THEN 'paid' ELSE 'active' END,
  paid_at = CASE WHEN a.balance <= 0 THEN COALESCE(paid_at, now()) ELSE NULL END
FROM public.accounts a
WHERE d.account_id = a.id
  AND d.is_bank_debt = TRUE
  AND a.type = 'credit';

-- 3. FINAL CLEANUP: Delete any Bank Debt with Balance <= 0 that is somehow still active?
-- The update above handles status. But let's be sure.

UPDATE public.debts
SET status = 'paid'
WHERE is_bank_debt = TRUE
  AND total_amount <= 0
  AND status = 'active';

-- Done.
