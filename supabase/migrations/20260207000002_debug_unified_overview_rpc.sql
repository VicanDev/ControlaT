-- =====================================================
-- CONTROLAT - DEBUG MAESTRO FINANCIAL ENGINE (RPC)
-- Migration: 20260207000002_debug_unified_overview_rpc.sql
-- Purpose: Add debug metadata to the RPC to identify the 0 debt issue
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_unified_finance_overview(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC,
    p_start_date DATE,
    p_end_date DATE
)
RETURNS JSONB AS $$
DECLARE
    v_net_worth NUMERIC := 0;
    v_payable NUMERIC := 0;
    v_receivable NUMERIC := 0;
    v_income NUMERIC := 0;
    v_expense NUMERIC := 0;
    v_tx_count BIGINT := 0;
    v_debug_user_count INT;
    v_debug_debt_rows INT;
    r RECORD;
BEGIN
    -- 0. Debug Info
    v_debug_user_count := array_length(p_user_ids, 1);
    
    -- 1. Calculate net worth (High Precision)
    v_net_worth := COALESCE(public.get_total_net_worth(p_user_ids, p_target_currency, p_target_rate), 0);
    
    -- 2. Get debt totals (Absolute Balance)
    SELECT 
        total_payable, 
        total_receivable 
    INTO v_payable, v_receivable 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    -- 3. Calculate income/expense (Convert each transaction in the date range)
    FOR r IN
        SELECT 
            t.type,
            t.amount,
            CASE 
                WHEN t.currency = 'PEN' THEN 0.267
                WHEN t.currency = 'USD' THEN 1.000
                WHEN t.currency = 'EUR' THEN 1.094
                WHEN t.currency = 'MXN' THEN 0.059
                WHEN t.currency = 'COP' THEN 0.00025
                WHEN t.currency = 'CLP' THEN 0.0010
                WHEN t.currency = 'ARS' THEN 0.0011
                WHEN t.currency = 'BRL' THEN 0.171
                ELSE COALESCE(t.exchange_rate, 1.000)
            END as tx_rate
        FROM public.transactions t
        WHERE user_id = ANY(p_user_ids)
          AND date >= p_start_date
          AND date <= p_end_date
    LOOP
        IF r.type = 'income' THEN
            v_income := v_income + public.convert_currency(r.amount, r.tx_rate, p_target_rate);
        ELSIF r.type = 'expense' THEN
            v_expense := v_expense + public.convert_currency(r.amount, r.tx_rate, p_target_rate);
        END IF;
    END LOOP;

    -- 4. Count transactions
    SELECT COUNT(*) 
    INTO v_tx_count
    FROM public.transactions
    WHERE user_id = ANY(p_user_ids)
      AND date >= p_start_date
      AND date <= p_end_date;

    -- Return consolidated object WITH DEBUG INFO
    RETURN jsonb_build_object(
        'net_worth', ROUND(COALESCE(v_net_worth, 0), 2),
        'total_payable', ROUND(COALESCE(v_payable, 0), 2),
        'total_receivable', ROUND(COALESCE(v_receivable, 0), 2),
        'income', ROUND(COALESCE(v_income, 0), 2),
        'expense', ROUND(COALESCE(v_expense, 0), 2),
        'transaction_count', COALESCE(v_tx_count, 0),
        'currency', p_target_currency,
        'calculated_at', now(),
        -- Debug properties
        'debug_user_count', v_debug_user_count,
        'debug_p_user_ids', p_user_ids::TEXT,
        'debug_v_payable', v_payable
    );
END;
$$ LANGUAGE plpgsql STABLE;
