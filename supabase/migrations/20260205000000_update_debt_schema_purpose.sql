-- =====================================================
-- CONTROLAT - DEBT PURPOSE & ACCOUNT INTEGRATION
-- Migration: 20260205000000_update_debt_schema_purpose.sql
-- =====================================================

-- 1. Añadir columnas a la tabla de deudas
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS purpose TEXT;
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL;

-- 2. Actualizar el motor de precisión para usar la cuenta seleccionada en la creación de deuda
CREATE OR REPLACE FUNCTION public.fn_sync_debt_creation_to_transaction()
RETURNS TRIGGER AS $$
DECLARE
    v_transaction_id UUID;
    v_tx_type TEXT;
    v_tx_desc TEXT;
    v_tx_category_id UUID;
BEGIN
    -- Only sync if auto_create_transaction is enabled
    IF NEW.auto_create_transaction = true AND NEW.linked_transaction_id IS NULL THEN
        -- Determine transaction type based on debt type
        -- receivable: money you lent. (Expense)
        -- payable: money you borrowed. (Income)
        IF NEW.type = 'receivable' THEN
            v_tx_type := 'expense';
            v_tx_desc := 'Préstamo a ' || NEW.person;
        ELSE
            v_tx_type := 'income';
            v_tx_desc := 'Préstamo de ' || NEW.person;
        END IF;

        -- Try to find or use a "Loans/Préstamos" category
        SELECT id INTO v_tx_category_id FROM public.categories 
        WHERE name IN ('Préstamos', 'Deudas', 'Préstamos y Créditos') 
        LIMIT 1;

        -- Create the linked transaction
        INSERT INTO public.transactions (
            user_id, 
            account_id, 
            amount, 
            date, 
            type, 
            description, 
            category_id, 
            currency, 
            exchange_rate
        ) VALUES (
            NEW.user_id, 
            -- USAR LA CUENTA SELECCIONADA SI EXISTE, SI NO, FALLBACK A LA PRIMERA ACTIVA
            COALESCE(NEW.account_id, (SELECT id FROM public.accounts WHERE user_id = NEW.user_id AND is_active = true ORDER BY created_at ASC LIMIT 1)),
            NEW.total_amount, 
            NEW.created_at::date, 
            v_tx_type, 
            v_tx_desc, 
            v_tx_category_id,
            COALESCE(NEW.currency, 'PEN'),
            COALESCE(NEW.exchange_rate, 1)
        )
        RETURNING id INTO v_transaction_id;

        -- Link the newly created transaction to the debt
        NEW.linked_transaction_id := v_transaction_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Comentarios para documentación
COMMENT ON COLUMN public.debts.purpose IS 'Purpose of the debt (Investment, Education, Emergency, etc.)';
COMMENT ON COLUMN public.debts.account_id IS 'Target or source account for the initial debt transaction';
