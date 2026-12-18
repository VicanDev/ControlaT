-- =====================================================
-- CONTROLAT - INTERNATIONAL PRECISION ENGINE (v4.8)
-- Migration: 20260207000006_international_precision_v48.sql
-- Purpose: Establish currency-agnostic integrity and heal corrupted debt rates.
-- =====================================================

-- 1. Helper Permanente de Tasas (Fuente de Verdad en Servidor)
-- PEN = 0.267 (1 Sol en USD), USD = 1.0
CREATE OR REPLACE FUNCTION public.get_usd_rate(p_currency TEXT)
RETURNS NUMERIC AS $$
BEGIN
    RETURN CASE p_currency
        WHEN 'USD' THEN 1.000
        WHEN 'PEN' THEN 0.267
        WHEN 'MXN' THEN 0.059
        WHEN 'COP' THEN 0.00025
        WHEN 'CLP' THEN 0.0010
        WHEN 'ARS' THEN 0.0011
        WHEN 'BRL' THEN 0.171
        WHEN 'BOB' THEN 0.145
        WHEN 'UYU' THEN 0.025
        WHEN 'PYG' THEN 0.00013
        WHEN 'EUR' THEN 1.094
        ELSE 1.000 -- Default a USD si es desconocido
    END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 2. Reparar Trigger de Sincronización (Smart Sync)
-- Ahora asigna la tasa correcta dinámicamente según la moneda de la cuenta.
CREATE OR REPLACE FUNCTION public.fn_sync_cc_to_debt()
RETURNS TRIGGER AS $$
DECLARE
    v_debt_id UUID;
    v_usd_rate NUMERIC;
BEGIN
    -- Solo actuar si es tarjeta de crédito (o pasivo)
    IF NEW.type != 'credit' THEN 
        RETURN NEW;
    END IF;

    -- Obtener tasa oficial para la moneda de la cuenta
    v_usd_rate := public.get_usd_rate(NEW.currency);

    -- Verificar si existe una deuda vinculada a esta cuenta
    SELECT id INTO v_debt_id FROM public.debts WHERE account_id = NEW.id LIMIT 1;

    IF v_debt_id IS NOT NULL THEN
        -- Actualizar deuda existente (Sincronización de balance)
        UPDATE public.debts 
        SET 
            total_amount = ABS(NEW.balance),
            currency = NEW.currency,
            exchange_rate = v_usd_rate,
            description = 'Sincronización automática bancaria',
            updated_at = now()
        WHERE id = v_debt_id;
    ELSE
        -- Solo crear si el balance es negativo (el usuario debe dinero)
        IF NEW.balance < 0 THEN
            INSERT INTO public.debts (
                user_id, 
                person, 
                total_amount, 
                paid_amount, 
                currency, 
                exchange_rate, 
                type, 
                status, 
                description, 
                account_id,
                is_bank_debt
            )
            VALUES (
                NEW.user_id, 
                'Tarjeta: ' || NEW.name, 
                ABS(NEW.balance), 
                0, 
                NEW.currency, 
                v_usd_rate, 
                'payable', 
                'active', 
                'Sincronización automática bancaria', 
                NEW.id,
                TRUE
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Saneamiento de Datos (Heal Debts)
-- Corregir todas las deudas activas/pendientes cuyas tasas no coincidan con su moneda oficial.
DO $$
DECLARE
    v_updated_count INTEGER := 0;
BEGIN
    UPDATE public.debts
    SET exchange_rate = public.get_usd_rate(currency)
    WHERE status IN ('active', 'pending')
      AND (exchange_rate IS NULL OR exchange_rate != public.get_usd_rate(currency));
    
    GET DIAGNOSTICS v_updated_count = ROW_COUNT;
    RAISE NOTICE '✅ Saneadas % deudas con tasas de cambio incorrectas.', v_updated_count;
END $$;

-- 4. Motor de Net Worth Reparado (Consistencia v4.8)
CREATE OR REPLACE FUNCTION public.get_total_net_worth(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC DEFAULT 1
)
RETURNS NUMERIC AS $$
DECLARE
    v_accounts_balance NUMERIC := 0;
    v_receivables_balance NUMERIC := 0;
    v_payables_balance NUMERIC := 0;
BEGIN
    -- A. Sumar de Accounts (Efectivo y Débito)
    -- Para tarjetas de crédito, solo sumamos si tienen saldo a favor (balance < 0)
    SELECT COALESCE(SUM(
        CASE 
            WHEN type = 'credit' THEN 
                CASE WHEN balance < 0 THEN public.fn_convert_amount(-balance, public.get_usd_rate(currency), p_target_rate) 
                ELSE 0 END
            ELSE public.fn_convert_amount(balance, public.get_usd_rate(currency), p_target_rate)
        END
    ), 0)
    INTO v_accounts_balance
    FROM public.accounts
    WHERE user_id = ANY(p_user_ids) AND is_active = true;

    -- B. Deudas y Préstamos
    SELECT 
        COALESCE(SUM(public.fn_convert_amount(total_amount - COALESCE(paid_amount, 0), exchange_rate, p_target_rate)) 
        FILTER (WHERE type = 'payable' AND status IN ('pending', 'active')), 0) as total_payable,
        COALESCE(SUM(public.fn_convert_amount(total_amount - COALESCE(paid_amount, 0), exchange_rate, p_target_rate)) 
        FILTER (WHERE type = 'receivable' AND status IN ('pending', 'active')), 0) as total_receivable
    INTO v_payables_balance, v_receivables_balance
    FROM public.debts
    WHERE user_id = ANY(p_user_ids);

    RETURN v_accounts_balance + v_receivables_balance - v_payables_balance;
END;
$$ LANGUAGE plpgsql STABLE;

-- 5. Actualizar Comentarios de Auditoría
COMMENT ON FUNCTION public.get_usd_rate IS 'Fuente de verdad para el puente internacional USD (v4.8)';
COMMENT ON FUNCTION public.fn_sync_cc_to_debt IS 'Sincronizador inteligente de tarjetas con soporte multi-moneda (v4.8)';
COMMENT ON FUNCTION public.get_total_net_worth IS 'Cálculo de Patrimonio con motor de precisión universal (v4.8)';
