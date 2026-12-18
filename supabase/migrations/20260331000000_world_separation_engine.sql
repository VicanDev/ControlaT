-- =====================================================
-- CONTROLAT - WORLD-BASED DATA SEPARATION (v6.0)
-- Migration: 20260331000000_world_separation_engine.sql
-- Purpose: Filter financial overview by 'personal' or 'joint' context.
-- =====================================================

-- 1. Drop existing functions to update their signatures.
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(uuid[], text, numeric, date, date);
DROP FUNCTION IF EXISTS public.get_total_net_worth(uuid[], text, numeric);
DROP FUNCTION IF EXISTS public.get_multicurrency_overview(uuid[]);

-- 2. Refactored Multicurrency Overview (World-Aware)
CREATE OR REPLACE FUNCTION public.get_multicurrency_overview(
    p_user_ids UUID[],
    p_world TEXT DEFAULT 'personal'
)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH currency_list AS (
        SELECT DISTINCT currency FROM public.accounts WHERE user_id = ANY(p_user_ids) AND is_active = true AND world = p_world
        UNION
        SELECT DISTINCT currency FROM public.debts WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending') AND world = p_world
    ),
    account_stats AS (
        SELECT 
            currency,
            SUM(CASE 
                WHEN type = 'credit' THEN (CASE WHEN balance < 0 THEN ABS(balance) ELSE 0 END)
                ELSE balance 
            END) as total_assets
        FROM public.accounts
        WHERE user_id = ANY(p_user_ids) AND is_active = true AND world = p_world
        GROUP BY currency
    ),
    debt_stats AS (
        SELECT 
            currency,
            SUM(total_amount - COALESCE(paid_amount, 0)) as total_liabilities
        FROM public.debts
        WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending') AND type = 'payable' AND world = p_world
        GROUP BY currency
    ),
    receivable_stats AS (
        SELECT 
            currency,
            SUM(total_amount - COALESCE(paid_amount, 0)) as total_receivables
        FROM public.debts
        WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending') AND type = 'receivable' AND world = p_world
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

-- 3. Refactored Total Net Worth (World-Aware)
CREATE OR REPLACE FUNCTION public.get_total_net_worth(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC DEFAULT 1,
    p_world TEXT DEFAULT 'personal'
)
RETURNS NUMERIC AS $$
DECLARE
    v_overview JSONB;
    v_currency TEXT;
    v_data JSONB;
    v_total_converted NUMERIC := 0;
BEGIN
    v_overview := public.get_multicurrency_overview(p_user_ids, p_world);
    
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

-- 4. RPC: get_unified_finance_overview (The Final Filtered Engine)
CREATE OR REPLACE FUNCTION public.get_unified_finance_overview(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC,
    p_start_date DATE,
    p_end_date DATE,
    p_world TEXT DEFAULT 'personal'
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
    -- A. Patrimonio Global (Filtered by World)
    v_net_worth := public.get_total_net_worth(p_user_ids, p_target_currency, p_target_rate, p_world);
    
    -- B. Flujos de Transacciones (Ingreso/Gasto) (Filtered by World)
    SELECT 
        COALESCE(SUM(CASE WHEN type = 'income' THEN public.fn_convert_amount(amount, public.get_usd_rate(currency), p_target_rate) ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN type = 'expense' THEN public.fn_convert_amount(amount, public.get_usd_rate(currency), p_target_rate) ELSE 0 END), 0),
        COUNT(*)
    INTO v_income, v_expense, v_tx_count
    FROM public.transactions 
    WHERE user_id = ANY(p_user_ids) AND date >= p_start_date AND date <= p_end_date AND world = p_world;

    -- C. Proyección de Próximo Pago (Bank Debts strictly from the world)
    SELECT 
        COALESCE(SUM(public.fn_convert_amount((total_amount / GREATEST(installment_count, 1)), public.get_usd_rate(currency), p_target_rate)), 0),
        COUNT(*)
    INTO v_next_payment, v_bank_debts_count
    FROM public.debts 
    WHERE user_id = ANY(p_user_ids) AND status = 'active' AND is_bank_debt = TRUE AND world = p_world;

    RETURN jsonb_build_object(
        'net_worth', ROUND(v_net_worth, 2),
        'income', ROUND(v_income, 2),
        'expense', ROUND(v_expense, 2),
        'transaction_count', v_tx_count,
        'next_payment', ROUND(v_next_payment, 2),
        'bank_debts_count', v_bank_debts_count,
        'multicurrency_data', public.get_multicurrency_overview(p_user_ids, p_world),
        'currency', p_target_currency,
        'world', p_world,
        'calculated_at', now()
    );
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION public.get_unified_finance_overview IS 'World-aware finance overview (Personal vs Joint) with full multicurrency support (v6.0)';
