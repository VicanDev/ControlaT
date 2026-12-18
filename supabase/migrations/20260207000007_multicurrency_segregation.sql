-- =====================================================
-- CONTROLAT - MULTI-CURRENCY INDEPENDENCE (v5.2)
-- Migration: 20260207000007_multicurrency_segregation.sql
-- Purpose: Global server-side engine for currency-agnostic summaries.
-- =====================================================

-- 1. Limpieza de versiones antiguas (Evita el error 42P13 al sobreescribir defaults)
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(uuid[], text, numeric, date, date);
DROP FUNCTION IF EXISTS public.get_total_net_worth(uuid[], text, numeric);
DROP FUNCTION IF EXISTS public.get_multicurrency_overview(uuid[]);
DROP FUNCTION IF EXISTS public.fn_convert_amount(numeric, numeric, numeric);
DROP FUNCTION IF EXISTS public.get_usd_rate(text);

-- 2. Helper de Tasas (Fuente de Verdad en Servidor)
CREATE OR REPLACE FUNCTION public.get_usd_rate(p_currency TEXT)
RETURNS NUMERIC AS $$
BEGIN
    RETURN CASE UPPER(p_currency)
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
        ELSE 1.000
    END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 3. Motor de Conversión Universal
CREATE OR REPLACE FUNCTION public.fn_convert_amount(
    p_amount NUMERIC,
    p_from_rate NUMERIC,
    p_to_rate NUMERIC
)
RETURNS NUMERIC AS $$
BEGIN
    RETURN (COALESCE(p_amount, 0) * COALESCE(p_from_rate, 1)) / NULLIF(COALESCE(p_to_rate, 1), 0);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 4. Resumen Segregado Multi-moneda Puro (Capa de Datos Secunadaria)
CREATE OR REPLACE FUNCTION public.get_multicurrency_overview(
    p_user_ids UUID[]
)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH currency_list AS (
        SELECT DISTINCT currency FROM public.accounts WHERE user_id = ANY(p_user_ids) AND is_active = true
        UNION
        SELECT DISTINCT currency FROM public.debts WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending')
    ),
    account_stats AS (
        SELECT 
            currency,
            SUM(CASE 
                WHEN type = 'credit' THEN (CASE WHEN balance < 0 THEN ABS(balance) ELSE 0 END)
                ELSE balance 
            END) as total_assets
        FROM public.accounts
        WHERE user_id = ANY(p_user_ids) AND is_active = true
        GROUP BY currency
    ),
    debt_stats AS (
        SELECT 
            currency,
            SUM(total_amount - COALESCE(paid_amount, 0)) as total_liabilities
        FROM public.debts
        WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending') AND type = 'payable'
        GROUP BY currency
    ),
    receivable_stats AS (
        SELECT 
            currency,
            SUM(total_amount - COALESCE(paid_amount, 0)) as total_receivables
        FROM public.debts
        WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending') AND type = 'receivable'
        GROUP BY currency
    )
    SELECT jsonb_object_agg(
        cl.currency, 
        jsonb_build_object(
            'assets', ROUND(COALESCE(as_s.total_assets, 0), 2),
            'liabilities', ROUND(COALESCE(ds.total_liabilities, 0), 2),
            'receivables', ROUND(COALESCE(rs.total_receivables, 0), 2),
            'net_worth', ROUND(
                COALESCE(as_s.total_assets, 0) + 
                COALESCE(rs.total_receivables, 0) - 
                COALESCE(ds.total_liabilities, 0), 
            2)
        )
    )
    INTO v_result
    FROM currency_list cl
    LEFT JOIN account_stats as_s ON cl.currency = as_s.currency
    LEFT JOIN debt_stats ds ON cl.currency = ds.currency
    LEFT JOIN receivable_stats rs ON cl.currency = rs.currency;

    RETURN COALESCE(v_result, '{}'::JSONB);
END;
$$ LANGUAGE plpgsql STABLE;

-- 5. RPC: get_total_net_worth (Patrimonio Refactorizado)
CREATE OR REPLACE FUNCTION public.get_total_net_worth(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC DEFAULT 1
)
RETURNS NUMERIC AS $$
DECLARE
    v_overview JSONB;
    v_currency TEXT;
    v_data JSONB;
    v_total_converted NUMERIC := 0;
BEGIN
    v_overview := public.get_multicurrency_overview(p_user_ids);
    
    FOR v_currency, v_data IN SELECT * FROM jsonb_each(v_overview)
    LOOP
        v_total_converted := v_total_converted + public.fn_convert_amount(
            (v_data->>'net_worth')::NUMERIC,
            public.get_usd_rate(v_currency),
            p_target_rate
        );
    END LOOP;

    RETURN ROUND(v_total_converted, 2);
END;
$$ LANGUAGE plpgsql STABLE;

-- 6. RPC: get_unified_finance_overview (El Motor del Dashboard)
CREATE OR REPLACE FUNCTION public.get_unified_finance_overview(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC,
    p_start_date DATE,
    p_end_date DATE
)
RETURNS JSONB AS $$
DECLARE
    v_net_worth NUMERIC;
    v_income NUMERIC;
    v_expense NUMERIC;
    v_tx_count BIGINT;
    v_next_payment NUMERIC;
    v_bank_debts_count INTEGER;
BEGIN
    -- A. Patrimonio Global
    v_net_worth := public.get_total_net_worth(p_user_ids, p_target_currency, p_target_rate);
    
    -- B. Flujos de Transacciones (Ingreso/Gasto)
    SELECT 
        COALESCE(SUM(CASE WHEN type = 'income' THEN public.fn_convert_amount(amount, public.get_usd_rate(currency), p_target_rate) ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN type = 'expense' THEN public.fn_convert_amount(amount, public.get_usd_rate(currency), p_target_rate) ELSE 0 END), 0),
        COUNT(*)
    INTO v_income, v_expense, v_tx_count
    FROM public.transactions 
    WHERE user_id = ANY(p_user_ids) AND date >= p_start_date AND date <= p_end_date;

    -- C. Proyección de Próximo Pago (Lógica de Cuotas v5.0)
    SELECT 
        COALESCE(SUM(public.fn_convert_amount((total_amount / GREATEST(installment_count, 1)), public.get_usd_rate(currency), p_target_rate)), 0),
        COUNT(*)
    INTO v_next_payment, v_bank_debts_count
    FROM public.debts 
    WHERE user_id = ANY(p_user_ids) AND status = 'active' AND is_bank_debt = TRUE;

    RETURN jsonb_build_object(
        'net_worth', ROUND(v_net_worth, 2),
        'income', ROUND(v_income, 2),
        'expense', ROUND(v_expense, 2),
        'transaction_count', v_tx_count,
        'next_payment', ROUND(v_next_payment, 2),
        'bank_debts_count', v_bank_debts_count,
        'multicurrency_data', public.get_multicurrency_overview(p_user_ids),
        'currency', p_target_currency,
        'calculated_at', now()
    );
END;
$$ LANGUAGE plpgsql STABLE;

-- Actualizar comentarios
COMMENT ON FUNCTION public.get_multicurrency_overview IS 'Resumen segregado por divisa para arquitectura de independencia (v5.2)';
COMMENT ON FUNCTION public.get_total_net_worth IS 'Patrimonio Neto Global calculado sobre bases segregadas para máxima precisión (v5.2)';
COMMENT ON FUNCTION public.get_unified_finance_overview IS 'Motor unificado ultra-preciso para dashboard con soporte multi-moneda (v5.2)';
