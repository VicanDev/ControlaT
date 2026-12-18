-- =====================================================
-- CONTROLAT - SMART ZOMBIE KILLER (v2.0)
-- Migration: 20260216005000_smart_zombie_killer.sql
-- Purpose: Delete "Bank Debts" that are not linked to a valid Credit Card.
-- =====================================================

-- Logic:
-- A "Bank Debt" (is_bank_debt = true) is a mirror of a CREDIT CARD.
-- It should ONLY exist if linked to an account of type 'credit'.
-- If it's linked to NULL (deleted account) -> DELETE.
-- If it's linked to 'cash', 'debit', etc. (wrong link) -> DELETE.

DELETE FROM public.debts
WHERE is_bank_debt = TRUE
AND (
    account_id IS NULL 
    OR 
    account_id NOT IN (
        SELECT id FROM public.accounts WHERE type = 'credit'
    )
);

-- Force status update for any remaining valid Bank Debts 
-- (Ensure they match the credit card balance)
UPDATE public.debts d
SET 
  total_amount = a.balance,
  status = CASE WHEN a.balance <= 0 THEN 'paid' ELSE 'active' END
FROM public.accounts a
WHERE d.account_id = a.id
  AND d.is_bank_debt = TRUE
  AND a.type = 'credit';

-- Done.
