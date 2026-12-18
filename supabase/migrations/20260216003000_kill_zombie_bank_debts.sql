-- =====================================================
-- CONTROLAT - ZOMBIE DEBT KILLER (v1.0)
-- Migration: 20260216003000_kill_zombie_bank_debts.sql
-- Purpose: Delete "Ghost" bank debts that remain after an account deletion.
-- =====================================================

-- Scenario: 
-- User creates a Credit Card -> System creates a "Bank Debt" mirror (is_bank_debt = true).
-- User deletes the Credit Card -> "Bank Debt" remains active (account_id becomes NULL).
-- Result: Dashboard shows "+1 Compromiso" but Debt list shows nothing (or shows a broken record).

-- SOLUTION: Delete any debt marked as 'is_bank_debt' that has no associated account.

DELETE FROM public.debts 
WHERE is_bank_debt = TRUE 
  AND account_id IS NULL;

-- Fix Orphaned 'is_bank_debt' flags
-- If for some reason a normal debt got flagged as bank_debt but has no account, unflag it?
-- No, safer to delete if it's a True Zombie.
-- Manual debts should theoretically NOT have is_bank_debt=TRUE unless fn_sync_cc_to_debt set it.

-- Optional: Reset 'active' status for debts that should be 'paid'?
-- public.get_unified_finance_overview counts 'active'.
-- If a debt is effectively paid (paid_amount >= total_amount) but status is 'active', fix it.

UPDATE public.debts
SET 
    status = 'paid',
    paid_at = COALESCE(paid_at, now())
WHERE status = 'active' 
  AND paid_amount >= total_amount
  AND total_amount > 0;

-- Done.
