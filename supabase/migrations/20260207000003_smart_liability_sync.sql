-- =====================================================
-- CONTROLAT - SMART LIABILITY SYNC (v4.5)
-- Migration: 20260207000003_smart_liability_sync.sql
-- Purpose: Automatically sync Credit Card balances as mirrored entries in the Debts panel.
-- =====================================================

-- 1. Add account_id and is_bank_debt to debts table (FK + Flag)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'debts' AND column_name = 'account_id') THEN
        ALTER TABLE public.debts ADD COLUMN account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'debts' AND column_name = 'is_bank_debt') THEN
        ALTER TABLE public.debts ADD COLUMN is_bank_debt BOOLEAN DEFAULT FALSE;
    END IF;

    -- FIX: Asegurar que el check de status incluya 'active'
    ALTER TABLE public.debts DROP CONSTRAINT IF EXISTS debts_status_check;
    ALTER TABLE public.debts ADD CONSTRAINT debts_status_check CHECK (status IN ('active', 'paid', 'pending'));
END $$;

-- 2. Trigger Function: Sync Account to Debt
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

    -- Credit account balance in ControlaT: positive means user owes (debt)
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
            is_bank_debt, -- NUEVO: Marcamos como deuda bancaria
            description,
            start_date,
            auto_create_transaction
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
            TRUE, -- is_bank_debt = TRUE
            'Sincronización automática de Tarjeta de Crédito (Bancaria)',
            CURRENT_DATE,
            FALSE 
        );
    ELSIF v_debt_id IS NOT NULL THEN
        -- Update the mirrored debt to match the card balance
        UPDATE public.debts 
        SET 
            total_amount = GREATEST(NEW.balance, 0),
            is_bank_debt = TRUE, -- Aseguramos el flag
            status = CASE WHEN NEW.balance <= 0 THEN 'paid' ELSE 'active' END,
            paid_at = CASE WHEN NEW.balance <= 0 THEN now() ELSE NULL END
        WHERE id = v_debt_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Apply Trigger to accounts table
DROP TRIGGER IF EXISTS tr_sync_cc_to_debt ON public.accounts;
CREATE TRIGGER tr_sync_cc_to_debt
AFTER INSERT OR UPDATE OF balance ON public.accounts
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_cc_to_debt();

-- 4. Initial Sync for existing Credit Cards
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
)
SELECT 
    user_id,
    'Tarjeta: ' || name,
    balance,
    0,
    'payable',
    'active',
    currency,
    1.0,
    id,
    TRUE,
    'Sincronización automática de Tarjeta de Crédito (Bancaria)',
    CURRENT_DATE,
    FALSE
FROM public.accounts
WHERE type = 'credit' 
  AND balance > 0
  AND NOT EXISTS (SELECT 1 FROM public.debts WHERE account_id = public.accounts.id);

-- 5. Final Adjustment: Prevent double-counting in Net Worth
CREATE OR REPLACE FUNCTION public.get_total_net_worth(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC
)
RETURNS NUMERIC AS $$
DECLARE
    v_accounts_balance NUMERIC := 0;
    v_payables_balance NUMERIC := 0;
    v_receivables_balance NUMERIC := 0;
    r RECORD;
BEGIN
    FOR r IN 
        SELECT 
            CASE 
                WHEN a.currency = 'PEN' THEN 0.267
                WHEN a.currency = 'USD' THEN 1.000
                WHEN a.currency = 'EUR' THEN 1.094
                WHEN a.currency = 'MXN' THEN 0.059
                WHEN a.currency = 'COP' THEN 0.00025
                WHEN a.currency = 'CLP' THEN 0.0010
                WHEN a.currency = 'ARS' THEN 0.0011
                WHEN a.currency = 'BRL' THEN 0.171
                ELSE 1.000
            END as account_rate,
            CASE 
                WHEN type = 'credit' THEN 
                    CASE WHEN balance < 0 THEN -balance ELSE 0 END
                ELSE balance
            END as signed_balance
        FROM public.accounts a
        WHERE user_id = ANY(p_user_ids) AND is_active = true
    LOOP
        v_accounts_balance := v_accounts_balance + 
            public.convert_currency(r.signed_balance, r.account_rate, p_target_rate);
    END LOOP;

    SELECT total_payable, total_receivable 
    INTO v_payables_balance, v_receivables_balance 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    RETURN COALESCE(v_accounts_balance, 0) + COALESCE(v_receivables_balance, 0) - COALESCE(v_payables_balance, 0);
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON COLUMN public.debts.is_bank_debt IS 'Identifica si la deuda es un espejo automático de una tarjeta de crédito';
