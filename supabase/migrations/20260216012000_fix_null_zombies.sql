-- =====================================================
-- CONTROLAT - NULL ZOMBIE FIX (v4.0)
-- Migration: 20260216012000_fix_null_zombies.sql
-- Purpose: Fix debts with NULL amounts (which caused Sum=0 but Count=1) and Archived accounts.
-- =====================================================

-- 1. SANITIZE DATA (Fix NULLs)
-- If balance is NULL, it should be 0.
UPDATE public.accounts SET balance = 0 WHERE balance IS NULL;
UPDATE public.debts SET total_amount = 0 WHERE total_amount IS NULL;
UPDATE public.debts SET paid_amount = 0 WHERE paid_amount IS NULL;

-- 2. HANDLE ARCHIVED ACCOUNTS
-- If the linked account is Archived (is_active=false), the debt should be PAID/CLOSED.
UPDATE public.debts d
SET status = 'paid', paid_at = now()
FROM public.accounts a
WHERE d.account_id = a.id
  AND d.is_bank_debt = TRUE
  AND a.is_active = FALSE
  AND d.status = 'active';

-- 3. RE-RUN SMART CLEANUP (With NULL safety)
DELETE FROM public.debts
WHERE is_bank_debt = TRUE
AND (
    account_id IS NULL 
    OR 
    account_id NOT IN (SELECT id FROM public.accounts WHERE type = 'credit')
);

-- 4. NUCLEAR FORCE CLOSE (With NULL safety)
-- Now that NULLs are 0, this logic will finally catch the zombie.
UPDATE public.debts
SET status = 'paid', paid_at = now()
WHERE is_bank_debt = TRUE
  AND status = 'active'
  AND (total_amount <= 0 OR paid_amount >= total_amount);

-- Done.
