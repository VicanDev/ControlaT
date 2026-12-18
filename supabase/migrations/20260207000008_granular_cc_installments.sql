-- =====================================================
-- CONTROLAT - GRANULAR LIABILITY SYNC & INSTALLMENTS (v5.0)
-- Migration: 20260207000008_granular_cc_installments.sql
-- Purpose: Support specific installments for credit card transactions and avoid double-counting.
-- =====================================================

-- 1. Add installment_count to transactions
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS installment_count INTEGER DEFAULT 1;

-- 2. Refactor CC Sync Trigger Function
CREATE OR REPLACE FUNCTION public.fn_sync_cc_to_debt()
RETURNS TRIGGER AS $$
DECLARE
    v_master_debt_id UUID;
    v_specific_installments_total NUMERIC := 0;
    v_person_name TEXT;
    v_account_name TEXT;
    v_account_currency TEXT;
    v_account_type TEXT;
BEGIN
    -- Get account info
    SELECT name, currency, type INTO v_account_name, v_account_currency, v_account_type
    FROM public.accounts WHERE id = NEW.id;

    -- Only act on credit accounts
    IF v_account_type != 'credit' THEN
        RETURN NEW;
    END IF;

    -- A. Handle Specific Installment Transactions
    -- This part is triggered by transactions, but fn_sync_cc_to_debt is on accounts.
    -- Wait, the sync trigger for CC -> Debt is on account balance updates.
    -- We need a NEW trigger on transactions to create specific debts if installments > 1.
    
    -- B. Update Master Mirror
    -- The "Master Mirror" is the debt record that represents the general CC balance.
    -- To avoid double counting, it should be: Balance - Sum(Active Specific Installment Debts)
    
    -- Sum active specific debts for this account (those created from transactions with installments)
    SELECT COALESCE(SUM(total_amount - paid_amount), 0)
    INTO v_specific_installments_total
    FROM public.debts
    WHERE account_id = NEW.id 
      AND is_bank_debt = TRUE 
      AND linked_transaction_id IS NOT NULL 
      AND status = 'active';

    -- Search for the "Master Mirror" (the one WITHOUT a linked transaction)
    SELECT id INTO v_master_debt_id 
    FROM public.debts 
    WHERE account_id = NEW.id 
      AND linked_transaction_id IS NULL
      AND is_bank_debt = TRUE
    LIMIT 1;

    -- Logic for Master Mirror:
    -- We subtract the specific debts from the total balance.
    -- If Balance 1000 and Specific Debts 600, Master Mirror shows 400.
    -- Total Debt in UI will be 400 (Master) + 600 (Specific) = 1000. Correct.

    IF v_master_debt_id IS NULL AND (NEW.balance - v_specific_installments_total) > 0 THEN
        v_person_name := 'Tarjeta: ' || v_account_name;
        
        INSERT INTO public.debts (
            user_id,
            person,
            total_amount,
            paid_amount,
            type,
            status,
            currency,
            exchange_rate,
            account_id,
            is_bank_debt,
            description,
            start_date,
            auto_create_transaction
        ) VALUES (
            NEW.user_id,
            v_person_name,
            NEW.balance - v_specific_installments_total,
            0,
            'payable',
            'active',
            v_account_currency,
            1.0, 
            NEW.id,
            TRUE,
            'Saldo general de tarjeta (excluyendo cuotas específicas)',
            CURRENT_DATE,
            FALSE 
        );
    ELSIF v_master_debt_id IS NOT NULL THEN
        UPDATE public.debts 
        SET 
            total_amount = GREATEST(NEW.balance - v_specific_installments_total, 0),
            status = CASE WHEN (NEW.balance - v_specific_installments_total) <= 0 THEN 'paid' ELSE 'active' END,
            paid_at = CASE WHEN (NEW.balance - v_specific_installments_total) <= 0 THEN now() ELSE NULL END
        WHERE id = v_master_debt_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. New Trigger Function for Transactions (Installment Support)
CREATE OR REPLACE FUNCTION public.fn_on_transaction_installment_sync()
RETURNS TRIGGER AS $$
DECLARE
    v_account_type TEXT;
    v_account_name TEXT;
BEGIN
    -- Only for expenses on credit cards with installments > 1
    SELECT type, name INTO v_account_type, v_account_name 
    FROM public.accounts WHERE id = NEW.account_id;

    IF NEW.type = 'expense' AND v_account_type = 'credit' AND NEW.installment_count > 1 THEN
        -- Create a SPECIFIC debt for this transaction
        INSERT INTO public.debts (
            user_id,
            person,
            total_amount,
            paid_amount,
            type,
            status,
            currency,
            exchange_rate,
            account_id,
            is_bank_debt,
            linked_transaction_id,
            description,
            start_date,
            installment_count,
            auto_create_transaction
        ) VALUES (
            NEW.user_id,
            'Cuota Card: ' || v_account_name,
            NEW.amount,
            0,
            'payable',
            'active',
            NEW.currency,
            NEW.exchange_rate,
            NEW.account_id,
            TRUE,
            NEW.id,
            NEW.description,
            NEW.date::DATE,
            NEW.installment_count,
            FALSE
        );
        
        -- After inserting this debt, the account balance update trigger (fn_sync_cc_to_debt)
        -- will automatically trigger and recalculate the Master Mirror.
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Apply Transaction Trigger
DROP TRIGGER IF EXISTS tr_on_transaction_installment_sync ON public.transactions;
CREATE TRIGGER tr_on_transaction_installment_sync
AFTER INSERT ON public.transactions
FOR EACH ROW
EXECUTE FUNCTION public.fn_on_transaction_installment_sync();

-- 5. Audit Comments
COMMENT ON COLUMN public.transactions.installment_count IS 'Número de cuotas de la compra (v5.0)';
COMMENT ON FUNCTION public.fn_on_transaction_installment_sync() IS 'Crea deudas granulares para compras en cuotas con tarjeta (v5.0)';
