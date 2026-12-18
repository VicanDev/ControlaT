-- =====================================================
-- CONTROLAT - CRITICAL FIX: ACCOUNT BALANCE SYNC (v5.4)
-- Migration: 20260207000009_fix_balance_sync_trigger.sql
-- Purpose: Fix the trigger to include initial_balance in calculation.
--          Pre-existing trigger wiped out initial balances by only summing transactions.
-- =====================================================

CREATE OR REPLACE FUNCTION public.fn_sync_account_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_account_id UUID;
    v_account_type TEXT;
    v_initial_balance NUMERIC;
    v_transaction_sum NUMERIC;
    v_new_balance NUMERIC;
BEGIN
    -- Determine which account to update
    IF (TG_OP = 'DELETE') THEN
        v_account_id := OLD.account_id;
    ELSE
        v_account_id := NEW.account_id;
    END IF;

    -- Exit if no account_id
    IF v_account_id IS NULL THEN
        RETURN NULL;
    END IF;

    -- Get account details
    SELECT type, initial_balance INTO v_account_type, v_initial_balance 
    FROM public.accounts WHERE id = v_account_id;

    -- Calculate Transaction Sum based on Account Type
    IF v_account_type = 'credit' THEN
        -- Credit Card: Sum of Expenses - Payments (Positive = Debt)
        SELECT COALESCE(SUM(
            CASE 
                WHEN type = 'expense' THEN amount 
                WHEN type = 'income' THEN -amount 
                ELSE 0 
            END), 0)
        INTO v_transaction_sum
        FROM public.transactions
        WHERE account_id = v_account_id;
    ELSE
        -- Debit/Cash/Savings: Sum of Income - Expenses
        SELECT COALESCE(SUM(
            CASE 
                WHEN type = 'income' THEN amount 
                WHEN type = 'expense' THEN -amount 
                ELSE 0 
            END), 0)
        INTO v_transaction_sum
        FROM public.transactions
        WHERE account_id = v_account_id;
    END IF;

    -- Calculate Final Balance (Initial + Transactions)
    -- Note: For Credit Cards, if initial_balance represents starting debt, it should be added.
    v_new_balance := COALESCE(v_initial_balance, 0) + v_transaction_sum;

    -- Update the account record
    UPDATE public.accounts
    SET balance = v_new_balance
    WHERE id = v_account_id;

    -- If UPDATE changed account_id, also update the OLD account
    IF (TG_OP = 'UPDATE' AND OLD.account_id <> NEW.account_id) THEN
        -- Get details for OLD account
        SELECT type, initial_balance INTO v_account_type, v_initial_balance 
        FROM public.accounts WHERE id = OLD.account_id;
        
        IF v_account_type = 'credit' THEN
            SELECT COALESCE(SUM(CASE WHEN type = 'expense' THEN amount WHEN type = 'income' THEN -amount ELSE 0 END), 0)
            INTO v_transaction_sum FROM public.transactions WHERE account_id = OLD.account_id;
        ELSE
            SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0)
            INTO v_transaction_sum FROM public.transactions WHERE account_id = OLD.account_id;
        END IF;

        UPDATE public.accounts 
        SET balance = COALESCE(v_initial_balance, 0) + v_transaction_sum 
        WHERE id = OLD.account_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Force Recalculation for ALL Accounts immediately
DO $$
DECLARE
    acc record;
    v_tx_sum numeric;
    v_final_bal numeric;
BEGIN
    FOR acc IN SELECT * FROM public.accounts LOOP
        -- Calculate transaction sum
        IF acc.type = 'credit' THEN
            SELECT COALESCE(SUM(CASE WHEN type = 'expense' THEN amount WHEN type = 'income' THEN -amount ELSE 0 END), 0)
            INTO v_tx_sum FROM public.transactions WHERE account_id = acc.id;
        ELSE
            SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0)
            INTO v_tx_sum FROM public.transactions WHERE account_id = acc.id;
        END IF;
        
        -- Restore Balance = Initial + Transactions
        v_final_bal := COALESCE(acc.initial_balance, 0) + v_tx_sum;
        
        UPDATE public.accounts SET balance = v_final_bal WHERE id = acc.id;
    END LOOP;
END $$;
