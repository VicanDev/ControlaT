-- =====================================================
-- CONTROLAT - PRECISION ENGINE REPAIR (v4.7)
-- Migration: 20260207000005_fix_math_precision.sql
-- Purpose: Fix the broken math caused by hardcoded rates in v4.5.
-- =====================================================

-- 1. Restaurar Net Worth dinámico (Sin tasas hardcodeadas)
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
                CASE WHEN balance < 0 THEN public.fn_convert_amount(-balance, (CASE WHEN currency = 'PEN' THEN 1 ELSE p_target_rate END), p_target_rate) 
                ELSE 0 END
            ELSE public.fn_convert_amount(balance, (CASE WHEN currency = 'PEN' THEN 1 ELSE p_target_rate END), p_target_rate)
        END
    ), 0)
    INTO v_accounts_balance
    FROM public.accounts
    WHERE user_id = ANY(p_user_ids) AND is_active = true;

    -- B. Deudas y Préstamos
    SELECT total_payable, total_receivable 
    INTO v_payables_balance, v_receivables_balance 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    RETURN v_accounts_balance + v_receivables_balance - v_payables_balance;
END;
$$ LANGUAGE plpgsql STABLE;

-- 2. Asegurar que get_debt_totals sea robusto
CREATE OR REPLACE FUNCTION public.get_debt_totals(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC DEFAULT 1
)
RETURNS TABLE (
    total_payable NUMERIC,
    total_receivable NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COALESCE(SUM(public.fn_convert_amount(total_amount - COALESCE(paid_amount, 0), exchange_rate, p_target_rate)) 
        FILTER (WHERE type = 'payable' AND status IN ('pending', 'active')), 0) as total_payable,
        COALESCE(SUM(public.fn_convert_amount(total_amount - COALESCE(paid_amount, 0), exchange_rate, p_target_rate)) 
        FILTER (WHERE type = 'receivable' AND status IN ('pending', 'active')), 0) as total_receivable
    FROM public.debts
    WHERE user_id = ANY(p_user_ids);
END;
$$ LANGUAGE plpgsql STABLE;

-- 3. Actualizar Comentarios
COMMENT ON FUNCTION public.get_total_net_worth IS 'Cálculo de Patrimonio Neto con soporte multi-moneda reparado (v4.7)';
COMMENT ON FUNCTION public.get_debt_totals IS 'Cálculo de Deudas/Saldos con soporte multi-moneda reparado (v4.7)';
