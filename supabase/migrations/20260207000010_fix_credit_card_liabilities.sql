-- =====================================================
-- CONTROLAT - FIX CREDIT CARD LIABILITIES
-- Migration: 20260207000010_fix_credit_card_liabilities.sql
-- Purpose: Fix get_multicurrency_overview to properly account for credit cards as liabilities.
-- =====================================================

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
            -- Assets: anything that is not a credit card
            SUM(CASE WHEN type != 'credit' THEN COALESCE(balance, 0) ELSE 0 END) as account_assets,
            -- Liabilities: credit card used balances (assuming positive balance = debt on credit cards in UI)
            SUM(CASE WHEN type = 'credit' THEN COALESCE(balance, 0) ELSE 0 END) as account_liabilities
        FROM public.accounts
        WHERE user_id = ANY(p_user_ids) AND is_active = true
        GROUP BY currency
    ),
    debt_stats AS (
        SELECT 
            currency,
            SUM(total_amount - COALESCE(paid_amount, 0)) as debt_liabilities
        FROM public.debts
        WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending') AND type = 'payable'
        GROUP BY currency
    ),
    receivable_stats AS (
        SELECT 
            currency,
            SUM(total_amount - COALESCE(paid_amount, 0)) as debt_receivables
        FROM public.debts
        WHERE user_id = ANY(p_user_ids) AND status IN ('active', 'pending') AND type = 'receivable'
        GROUP BY currency
    )
    SELECT jsonb_object_agg(
        cl.currency, 
        jsonb_build_object(
            'assets', ROUND(COALESCE(as_s.account_assets, 0), 2),
            'liabilities', ROUND(COALESCE(ds.debt_liabilities, 0) + COALESCE(as_s.account_liabilities, 0), 2),
            'receivables', ROUND(COALESCE(rs.debt_receivables, 0), 2),
            'net_worth', ROUND(
                COALESCE(as_s.account_assets, 0) + 
                COALESCE(rs.debt_receivables, 0) - 
                (COALESCE(ds.debt_liabilities, 0) + COALESCE(as_s.account_liabilities, 0)), 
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
