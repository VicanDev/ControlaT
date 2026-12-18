-- =====================================================
-- CONTROLAT - DEBT TRANSACTION HEALER (v1.0)
-- Migration: 20260215233000_heal_missing_debt_transactions.sql
-- Purpose: Retroactively create missing transactions for debt payments.
-- =====================================================

DO $$
DECLARE
    r RECORD;
    v_tx_id UUID;
    v_tx_type TEXT;
    v_person_name TEXT;
    v_description TEXT;
BEGIN
    -- 1. Loop through ORPHANED PAYMENTS (Payments made but no transaction created)
    -- Only where account_id IS NOT NULL (meaning it should have affected a wallet)
    FOR r IN 
        SELECT 
            dp.id AS payment_id,
            dp.amount,
            dp.payment_date,
            dp.account_id,
            dp.notes,
            d.currency,
            d.exchange_rate,
            d.type AS debt_type,
            d.person,
            d.purpose,
            d.user_id 
        FROM public.debt_payments dp
        JOIN public.debts d ON d.id = dp.debt_id
        WHERE dp.linked_transaction_id IS NULL 
          AND dp.account_id IS NOT NULL
    LOOP
        -- Determine Transaction Type
        -- If Debt (Payable) -> Check -> Expense (Money OUT)
        -- If Loan (Receivable) -> Check -> Income (Money IN)
        IF r.debt_type = 'payable' THEN
            v_tx_type := 'expense';
            v_description := 'Pago a ' || r.person || ' (Deuda - Restaurado)';
        ELSE
            v_tx_type := 'income';
            v_description := 'Pago de ' || r.person || ' (Préstamo - Restaurado)';
        END IF;

        -- Create Transaction
        INSERT INTO public.transactions (
            user_id,
            account_id,
            amount,
            type,
            description,
            date,
            currency,
            exchange_rate,
            created_at,
            category_id 
        ) VALUES (
            r.user_id,
            r.account_id,
            r.amount,
            v_tx_type,
            v_description,
            (r.payment_date::DATE), 
            r.currency,
            r.exchange_rate,
            r.payment_date,
            NULL
        ) RETURNING id INTO v_tx_id;

        -- Link Transaction to Payment
        UPDATE public.debt_payments
        SET linked_transaction_id = v_tx_id
        WHERE id = r.payment_id;

    END LOOP;

    -- 2. Loop through ORPHANED DEBTS (Debts created with "Auto Create" but no transaction)
    -- ... (Similar logic if needed, but focus is on payments as per user request)
    -- For now, focusing on Payments which affect ongoing balance updates consistently.

END $$;

-- 3. Force Account Balance Recalculation (Just in case)
-- The trigger on transactions table should handle it, but we can call the balance sync function to be sure.
-- (Only if it exists and is reliable. Trigger relies on it).
