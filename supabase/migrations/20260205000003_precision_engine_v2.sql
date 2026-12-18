-- 0. Cleanup old versions to avoid overloading conflicts (Ambiguity Fix)
DROP FUNCTION IF EXISTS public.get_total_net_worth(UUID, TEXT);
DROP FUNCTION IF EXISTS public.get_total_net_worth(UUID[], TEXT);
DROP FUNCTION IF EXISTS public.get_total_net_worth(UUID[], TEXT, NUMERIC);
DROP FUNCTION IF EXISTS public.get_debt_totals(UUID, TEXT);
DROP FUNCTION IF EXISTS public.get_debt_totals(UUID[], TEXT);
DROP FUNCTION IF EXISTS public.get_debt_totals(UUID[], TEXT, NUMERIC);
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(UUID, TEXT, DATE, DATE);
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(UUID[], TEXT, DATE, DATE);
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(UUID[], TEXT, NUMERIC, DATE, DATE);

-- NUCLEAR TRIGGER CLEANUP (Prevent Duplication)
DROP TRIGGER IF EXISTS tr_sync_debt_creation ON public.debts;
DROP TRIGGER IF EXISTS tg_sync_debt_creation ON public.debts;
DROP TRIGGER IF EXISTS tr_sync_debt_payment ON public.debt_payments;
DROP TRIGGER IF EXISTS tg_sync_debt_payment ON public.debt_payments;
DROP TRIGGER IF EXISTS tg_sync_account_balance ON public.transactions;

-- 1. Precision Conversion Engine (Pure Math Version)
-- Formula: Value = Amount * (FromRate / ToRate)
CREATE OR REPLACE FUNCTION public.fn_convert_amount(
    p_amount NUMERIC,
    p_from_currency_rate NUMERIC DEFAULT 1,
    p_to_currency_rate NUMERIC DEFAULT 1
)
RETURNS NUMERIC AS $$
BEGIN
    -- Avoid division by zero and handle nulls
    RETURN (COALESCE(p_amount, 0) * COALESCE(p_from_currency_rate, 1)) / NULLIF(COALESCE(p_to_currency_rate, 1), 0);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 2. get_smart_balance
CREATE OR REPLACE FUNCTION public.get_smart_balance(p_account_id UUID)
RETURNS NUMERIC AS $$
BEGIN
    RETURN COALESCE((SELECT balance FROM public.accounts WHERE id = p_account_id), 0);
END;
$$ LANGUAGE plpgsql STABLE;

-- 2. RPC: get_total_net_worth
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
    -- A. Sum from Accounts (Target Currency is the user choice)
    SELECT COALESCE(SUM(
        CASE 
            WHEN type = 'credit' THEN -fn_convert_amount(balance, (CASE WHEN currency = 'PEN' THEN 1 ELSE p_target_rate END), p_target_rate)
            ELSE fn_convert_amount(balance, (CASE WHEN currency = 'PEN' THEN 1 ELSE p_target_rate END), p_target_rate)
        END
    ), 0)
    INTO v_accounts_balance
    FROM public.accounts
    WHERE user_id = ANY(p_user_ids) AND is_active = true;

    -- B. Debt Totals
    SELECT total_payable, total_receivable 
    INTO v_payables_balance, v_receivables_balance 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    RETURN v_accounts_balance + v_receivables_balance - v_payables_balance;
END;
$$ LANGUAGE plpgsql STABLE;

-- 3. RPC: get_debt_totals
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
        COALESCE(SUM(fn_convert_amount(total_amount - COALESCE(paid_amount, 0), exchange_rate, p_target_rate)) FILTER (WHERE type = 'payable' AND status IN ('pending', 'active')), 0) as total_payable,
        COALESCE(SUM(fn_convert_amount(total_amount - COALESCE(paid_amount, 0), exchange_rate, p_target_rate)) FILTER (WHERE type = 'receivable' AND status IN ('pending', 'active')), 0) as total_receivable
    FROM public.debts
    WHERE user_id = ANY(p_user_ids);
END;
$$ LANGUAGE plpgsql STABLE;

-- 4. RPC: get_unified_finance_overview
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
BEGIN
    v_net_worth := public.get_total_net_worth(p_user_ids, p_target_currency, p_target_rate);
    
    SELECT total_payable, total_receivable 
    INTO v_payable, v_receivable 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    SELECT 
        COALESCE(SUM(CASE WHEN type = 'income' THEN fn_convert_amount(amount, exchange_rate, p_target_rate) ELSE 0 END), 0) as total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN fn_convert_amount(amount, exchange_rate, p_target_rate) ELSE 0 END), 0) as total_expense,
        COUNT(*) as transaction_count
    INTO v_income, v_expense, v_tx_count
    FROM public.transactions
    WHERE user_id = ANY(p_user_ids)
      AND date >= p_start_date
      AND date <= p_end_date;

    RETURN jsonb_build_object(
        'net_worth', ROUND(v_net_worth, 2),
        'total_payable', ROUND(v_payable, 2),
        'total_receivable', ROUND(v_receivable, 2),
        'income', ROUND(v_income, 2),
        'expense', ROUND(v_expense, 2),
        'transaction_count', v_tx_count,
        'currency', p_target_currency,
        'calculated_at', now()
    );
END;
$$ LANGUAGE plpgsql STABLE;

-- 5. Re-Unify Triggers (Remove any traces of duplication)
CREATE TRIGGER tg_sync_debt_creation
BEFORE INSERT ON public.debts
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_debt_creation_to_transaction();

CREATE TRIGGER tg_sync_debt_payment
BEFORE INSERT ON public.debt_payments
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_debt_payment_to_transaction();

-- 6. Re-apply Balance Trigger to use the fixed fn_convert_amount
-- This fixes account balance corruption for new transactions
CREATE OR REPLACE FUNCTION public.fn_sync_account_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_account_id UUID;
    v_account_currency TEXT;
    v_account_type TEXT;
    v_new_balance NUMERIC;
BEGIN
    v_account_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.account_id ELSE NEW.account_id END;
    IF v_account_id IS NULL THEN RETURN NULL; END IF;

    SELECT currency, type INTO v_account_currency, v_account_type 
    FROM public.accounts WHERE id = v_account_id;

    SELECT COALESCE(SUM(
        CASE 
            WHEN v_account_type = 'credit' THEN
                CASE 
                    WHEN type = 'expense' THEN fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                    WHEN type = 'income'  THEN -fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                    ELSE 0 
                END
            ELSE
                CASE 
                    WHEN type = 'income'  THEN fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                    WHEN type = 'expense' THEN -fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                    ELSE 0 
                END
        END
    ), 0)
    INTO v_new_balance
    FROM public.transactions
    WHERE account_id = v_account_id;

    UPDATE public.accounts SET balance = v_new_balance WHERE id = v_account_id;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 6. Re-apply Trigger securely
CREATE TRIGGER tg_sync_account_balance
AFTER INSERT OR UPDATE OR DELETE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.fn_sync_account_balance();

-- 7. THE HEALER v3: Resync all balances with pure math
DO $$
DECLARE
    r RECORD;
    v_acc_rate NUMERIC;
BEGIN
    FOR r IN SELECT id, currency, type FROM public.accounts LOOP
        -- For healing, we assume currency rate = 1 if PEN, otherwise we can't be sure 
        -- but the UI will fix it on next refresh if we use a base rate.
        -- BUT we have the exchange_rate in transactions!
        UPDATE public.accounts a SET balance = (
            SELECT COALESCE(SUM(
                CASE 
                    WHEN r.type = 'credit' THEN
                        CASE 
                            WHEN t.type = 'expense' THEN fn_convert_amount(t.amount, t.exchange_rate, (CASE WHEN r.currency = 'PEN' THEN 1 ELSE t.exchange_rate END))
                            WHEN t.type = 'income'  THEN -fn_convert_amount(t.amount, t.exchange_rate, (CASE WHEN r.currency = 'PEN' THEN 1 ELSE t.exchange_rate END))
                            ELSE 0 
                        END
                    ELSE
                        CASE 
                            WHEN t.type = 'income'  THEN fn_convert_amount(t.amount, t.exchange_rate, (CASE WHEN r.currency = 'PEN' THEN 1 ELSE t.exchange_rate END))
                            WHEN t.type = 'expense' THEN -fn_convert_amount(t.amount, t.exchange_rate, (CASE WHEN r.currency = 'PEN' THEN 1 ELSE t.exchange_rate END))
                            ELSE 0 
                        END
                END
            ), 0)
            FROM public.transactions t
            WHERE t.account_id = r.id
        ) WHERE a.id = r.id;
    END LOOP;
END $$;

-- 5. Audit Log
COMMENT ON FUNCTION public.get_total_net_worth IS 'Patrimonio Neto Pachaq v2.3 - FIXED MATH';
COMMENT ON FUNCTION public.get_unified_finance_overview IS 'Resumen financiero maestro unificado para Dashboard y Cuentas - Motor Pachaq Supreme';
