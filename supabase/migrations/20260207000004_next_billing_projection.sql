-- =====================================================
-- CONTROLAT - NEXT BILLING CYCLE PROJECTION
-- Migration: 20260207000004_next_billing_projection.sql
-- =====================================================

-- 1. RPC: Calcular el monto del próximo vencimiento (Solo cuotas del mes)
CREATE OR REPLACE FUNCTION public.get_next_billing_summary(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC DEFAULT 1
)
RETURNS TABLE (
    total_next_payment NUMERIC,
    bank_debts_count INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COALESCE(SUM(
            public.fn_convert_amount(
                (total_amount / GREATEST(installment_count, 1)), 
                exchange_rate, 
                p_target_rate
            )
        ) FILTER (WHERE status = 'active' AND is_bank_debt = TRUE), 0) as total_next_payment,
        COUNT(*) FILTER (WHERE status = 'active' AND is_bank_debt = TRUE)::INTEGER as bank_debts_count
    FROM public.debts
    WHERE user_id = ANY(p_user_ids);
END;
$$ LANGUAGE plpgsql STABLE;

-- 2. Actualizar Unified Finance Overview para incluir la proyección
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
    v_payable NUMERIC;
    v_receivable NUMERIC;
    v_income NUMERIC;
    v_expense NUMERIC;
    v_tx_count BIGINT;
    v_next_payment NUMERIC;
    v_bank_debts_count INTEGER;
    v_multicurrency_data JSONB;
BEGIN
    -- 1. Net Worth (Total)
    v_net_worth := public.get_total_net_worth(p_user_ids, p_target_currency, p_target_rate);
    
    -- 2. Debt Totals (Total Liabilities)
    SELECT total_payable, total_receivable 
    INTO v_payable, v_receivable 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    -- 3. Next Billing Projection (Installments due this month)
    SELECT total_next_payment, bank_debts_count
    INTO v_next_payment, v_bank_debts_count
    FROM public.get_next_billing_summary(p_user_ids, p_target_currency, p_target_rate);

    -- 4. Period Performance (Transactions)
    SELECT 
        COALESCE(SUM(CASE WHEN type = 'income' THEN public.fn_convert_amount(amount, exchange_rate, p_target_rate) ELSE 0 END), 0) as total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN public.fn_convert_amount(amount, exchange_rate, p_target_rate) ELSE 0 END), 0) as total_expense,
        COUNT(*) as transaction_count
    INTO v_income, v_expense, v_tx_count
    FROM public.transactions
    WHERE user_id = ANY(p_user_ids)
      AND date >= p_start_date
      AND date <= p_end_date;

    -- 5. Multi-currency Segregated Data (v4.9)
    v_multicurrency_data := public.get_multicurrency_overview(p_user_ids);

    RETURN jsonb_build_object(
        'net_worth', ROUND(v_net_worth, 2),
        'total_payable', ROUND(v_payable, 2),
        'total_receivable', ROUND(v_receivable, 2),
        'next_payment', ROUND(v_next_payment, 2),
        'bank_debts_count', v_bank_debts_count,
        'income', ROUND(v_income, 2),
        'expense', ROUND(v_expense, 2),
        'transaction_count', v_tx_count,
        'multicurrency_data', v_multicurrency_data,
        'currency', p_target_currency,
        'calculated_at', now()
    );
END;
$$ LANGUAGE plpgsql STABLE;

-- Comentario de Auditoría
COMMENT ON FUNCTION public.get_unified_finance_overview IS 'Resumen financiero con Proyección de Próximo Vencimiento (v4.6)';
