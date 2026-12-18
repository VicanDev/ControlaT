-- =====================================================
-- CONTROLAT - PACHAQ PRECISION ENGINE (UNIFIED SYNC)
-- Migration: 20260205000001_pachaq_precision_unification.sql
-- =====================================================

-- 1. Asegurar categoría de Préstamos
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.categories WHERE name = 'Préstamos') THEN
        INSERT INTO public.categories (name, type, icon, color)
        VALUES ('Préstamos', 'expense', '💰', '#F59E0B');
    END IF;
END $$;

-- 2. Función Unificada: Sincronización de Creación de Deuda
CREATE OR REPLACE FUNCTION public.fn_sync_debt_creation_to_transaction()
RETURNS TRIGGER AS $$
DECLARE
    v_transaction_id UUID;
    v_tx_type TEXT;
    v_tx_desc TEXT;
    v_tx_category_id UUID;
    v_target_account_id UUID;
BEGIN
    -- Solo sincronizar si auto_create_transaction es true y no hay transacción vinculada ya
    IF NEW.auto_create_transaction = true AND NEW.linked_transaction_id IS NULL THEN
        -- Determinar tipo de transacción basado en el tipo de deuda
        -- receivable: prestaste dinero (Gasto)
        -- payable: te prestaron dinero (Ingreso)
        IF NEW.type = 'receivable' THEN
            v_tx_type := 'expense';
            v_tx_desc := 'Préstamo a ' || NEW.person || COALESCE(' (' || NEW.purpose || ')', '');
        ELSE
            v_tx_type := 'income';
            v_tx_desc := 'Préstamo de ' || NEW.person || COALESCE(' (' || NEW.purpose || ')', '');
        END IF;

        -- Buscar categoría de préstamos
        SELECT id INTO v_tx_category_id FROM public.categories 
        WHERE name IN ('Préstamos', 'Deudas', 'Préstamos y Créditos') 
        LIMIT 1;

        -- Determinar cuenta destino/origen (Obligatorio en Pachaq)
        v_target_account_id := COALESCE(
            NEW.account_id, 
            (SELECT id FROM public.accounts WHERE user_id = NEW.user_id AND is_active = true ORDER BY created_at ASC LIMIT 1)
        );

        -- Crear la transacción vinculada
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
            v_target_account_id,
            NEW.total_amount, 
            NEW.created_at::date, 
            v_tx_type, 
            v_tx_desc, 
            v_tx_category_id,
            COALESCE(NEW.currency, 'PEN'),
            COALESCE(NEW.exchange_rate, 1)
        )
        RETURNING id INTO v_transaction_id;

        -- Vincular la transacción a la deuda
        NEW.linked_transaction_id := v_transaction_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Función Unificada: Sincronización de Pagos de Deuda
CREATE OR REPLACE FUNCTION public.fn_sync_debt_payment_to_transaction()
RETURNS TRIGGER AS $$
DECLARE
    v_debt RECORD;
    v_transaction_id UUID;
    v_tx_type TEXT;
    v_tx_desc TEXT;
    v_tx_category_id UUID;
BEGIN
    -- Obtener detalles de la deuda
    SELECT * INTO v_debt FROM public.debts WHERE id = NEW.debt_id;
    
    -- Solo sincronizar si la deuda tiene habilitada la creación automática
    IF v_debt.auto_create_transaction = true THEN
        -- Determinar tipo de transacción basado en el tipo de deuda
        -- receivable: préstamo a otros. El pago de ellos es un INGRESO para ti.
        -- payable: deuda propia. El pago tuyo es un GASTO.
        IF v_debt.type = 'receivable' THEN
            v_tx_type := 'income';
            v_tx_desc := 'Cobro de Préstamo: ' || v_debt.person;
        ELSE
            v_tx_type := 'expense';
            v_tx_desc := 'Pago de Deuda: ' || v_debt.person;
        END IF;

        -- Buscar categoría de préstamos
        SELECT id INTO v_tx_category_id FROM public.categories 
        WHERE name IN ('Préstamos', 'Deudas', 'Préstamos y Créditos') 
        LIMIT 1;

        -- Crear la transacción vinculada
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
            v_debt.user_id, 
            COALESCE(NEW.account_id, (SELECT id FROM public.accounts WHERE user_id = v_debt.user_id AND is_active = true ORDER BY created_at ASC LIMIT 1)),
            NEW.amount, 
            NEW.payment_date::date, 
            v_tx_type, 
            v_tx_desc, 
            v_tx_category_id,
            COALESCE(v_debt.currency, 'PEN'),
            COALESCE(v_debt.exchange_rate, 1)
        )
        RETURNING id INTO v_transaction_id;

        -- Vincular la transacción al pago
        NEW.linked_transaction_id := v_transaction_id;
    END IF;

    -- Actualizar totales y estado de la deuda de forma atómica
    UPDATE public.debts 
    SET 
        paid_amount = COALESCE(paid_amount, 0) + NEW.amount,
        status = CASE 
            WHEN (COALESCE(paid_amount, 0) + NEW.amount) >= total_amount THEN 'paid' 
            ELSE 'pending' 
        END,
        updated_at = now()
    WHERE id = NEW.debt_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Re-asociar Triggers
DROP TRIGGER IF EXISTS tg_sync_debt_creation ON public.debts;
CREATE TRIGGER tg_sync_debt_creation
BEFORE INSERT ON public.debts
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_debt_creation_to_transaction();

DROP TRIGGER IF EXISTS tg_sync_debt_payment ON public.debt_payments;
CREATE TRIGGER tg_sync_debt_payment
BEFORE INSERT ON public.debt_payments
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_debt_payment_to_transaction();

-- 5. Comentarios de Auditoría
COMMENT ON FUNCTION public.fn_sync_debt_creation_to_transaction IS 'Unified multi-currency sync for debt creation - Pachaq Engine';
COMMENT ON FUNCTION public.fn_sync_debt_payment_to_transaction IS 'Unified multi-currency sync for debt payments - Pachaq Engine';
