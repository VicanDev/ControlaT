-- Fix: Credit Card World Visibility Sync (Inheritance & Data Correction)
-- Migration: 20260407000002_fix_joint_cc_visibility.sql

-- 1. Redefine Sync Trigger Function (Ensure world inheritance)
CREATE OR REPLACE FUNCTION public.fn_sync_cc_to_debt()
RETURNS TRIGGER AS $$
DECLARE
    v_debt_id UUID;
    v_person_name TEXT;
BEGIN
    -- Only act on credit accounts
    IF NEW.type != 'credit' THEN
        RETURN NEW;
    END IF;

    -- Search for existing mirrored debt
    SELECT id INTO v_debt_id 
    FROM public.debts 
    WHERE account_id = NEW.id 
    LIMIT 1;

    -- If no debt record exists and there is a balance, create one
    IF v_debt_id IS NULL AND NEW.balance > 0 THEN
        v_person_name := 'Tarjeta: ' || NEW.name;
        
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
            auto_create_transaction,
            world  -- NUEVO: Heredamos el mundo de la cuenta (Personal/Joint)
        ) VALUES (
            NEW.user_id,
            v_person_name,
            NEW.balance,
            0,
            'payable',
            'active',
            NEW.currency,
            1.0, 
            NEW.id,
            TRUE,
            'Sincronización automática de Tarjeta de Crédito (Bancaria)',
            CURRENT_DATE,
            FALSE,
            NEW.world -- Sincronización de mundo
        );
    ELSIF v_debt_id IS NOT NULL THEN
        -- Update the mirrored debt and keep world property in sync
        UPDATE public.debts 
        SET 
            total_amount = GREATEST(NEW.balance, 0),
            is_bank_debt = TRUE,
            world = NEW.world, -- Mantenemos el mundo actualizado
            status = CASE WHEN NEW.balance <= 0 THEN 'paid' ELSE 'active' END,
            paid_at = CASE WHEN NEW.balance <= 0 THEN now() ELSE NULL END
        WHERE id = v_debt_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Data Repair: Align existing Bank Debts and Transactions to Account World
DO $$
BEGIN
    -- A. Update all mirrored debts to match their account's world
    UPDATE public.debts d
    SET world = a.world
    FROM public.accounts a
    WHERE d.account_id = a.id
    AND d.is_bank_debt = TRUE;

    -- B. Update transactions that were incorrectly created as personal
    -- This includes payments registered to these debts
    UPDATE public.transactions t
    SET world = d.world
    FROM public.debts d
    WHERE t.account_id = d.account_id
    AND d.is_bank_debt = TRUE
    AND t.world = 'personal' 
    AND d.world = 'joint';
END $$;
