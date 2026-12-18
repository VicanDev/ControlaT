-- =====================================================
-- CONTROLAT - NUCLEAR CLEANUP (Emergency Fix)
-- Migration: 20260205000004_nuclear_debt_cleanup.sql
-- =====================================================
-- This script will COMPLETELY reset the debt synchronization system
-- and clean up all duplicated/corrupted transaction data

-- STEP 1: REMOVE ALL SYNC TRIGGERS (Nuclear)
DROP TRIGGER IF EXISTS tr_sync_debt_creation ON public.debts CASCADE;
DROP TRIGGER IF EXISTS tg_sync_debt_creation ON public.debts CASCADE;
DROP TRIGGER IF EXISTS tr_sync_debt_payment ON public.debt_payments CASCADE;
DROP TRIGGER IF EXISTS tg_sync_debt_payment ON public.debt_payments CASCADE;
DROP TRIGGER IF EXISTS tg_sync_account_balance ON public.transactions CASCADE;

-- STEP 2: DELETE ALL AUTO-GENERATED DEBT TRANSACTIONS
-- These are the duplicated transactions causing the inflation
DELETE FROM public.transactions 
WHERE description ILIKE '%Préstamo a%' 
   OR description ILIKE '%Préstamo de%'
   OR description ILIKE '%Pago de Deuda%'
   OR description ILIKE '%Cobro de%'
   OR category_id IN (SELECT id FROM public.categories WHERE name IN ('Préstamos', 'Deudas', 'Préstamos y Créditos'));

-- STEP 3: RESET ALL DEBT LINKED TRANSACTIONS
UPDATE public.debts SET linked_transaction_id = NULL;
UPDATE public.debt_payments SET linked_transaction_id = NULL;

-- STEP 4: DISABLE AUTO-SYNC FOR ALL EXISTING DEBTS
-- This prevents future duplications until the user is ready
UPDATE public.debts SET auto_create_transaction = FALSE;

-- STEP 5: RECALCULATE ALL ACCOUNT BALANCES FROM SCRATCH
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id, currency, type FROM public.accounts LOOP
        UPDATE public.accounts SET balance = (
            SELECT COALESCE(SUM(
                CASE 
                    WHEN r.type = 'credit' THEN
                        CASE 
                            WHEN t.type = 'expense' THEN t.amount
                            WHEN t.type = 'income'  THEN -t.amount
                            ELSE 0 
                        END
                    ELSE
                        CASE 
                            WHEN t.type = 'income'  THEN t.amount
                            WHEN t.type = 'expense' THEN -t.amount
                            ELSE 0 
                        END
                END
            ), 0)
            FROM public.transactions t
            WHERE t.account_id = r.id
        ) WHERE id = r.id;
    END LOOP;
END $$;

-- STEP 6: LOG THE CLEANUP
COMMENT ON TABLE public.debts IS 'Nuclear cleanup executed - auto_create_transaction disabled. User must manually create transactions if needed.';
