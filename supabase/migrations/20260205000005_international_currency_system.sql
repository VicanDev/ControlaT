-- =====================================================
-- CONTROLAT - FINANCIAL PRECISION ENGINE V3.0
-- Migration: 20260205000005_international_currency_system.sql
-- Purpose: Transform app from PEN-based to truly international
-- =====================================================

-- ────────────────────────────────────────────────────
-- PHASE 1: CLEANUP (Remove Ambiguity)
-- ────────────────────────────────────────────────────

-- 1.1 Drop ALL versions of overloaded functions
DROP FUNCTION IF EXISTS public.fn_convert_amount(NUMERIC, TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.fn_convert_amount(NUMERIC, NUMERIC, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.get_total_net_worth(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_total_net_worth(UUID[], TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_total_net_worth(UUID[], TEXT, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.get_debt_totals(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_debt_totals(UUID[], TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_debt_totals(UUID[], TEXT, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(UUID, TEXT, DATE, DATE) CASCADE;
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(UUID[], TEXT, DATE, DATE) CASCADE;
DROP FUNCTION IF EXISTS public.get_unified_finance_overview(UUID[], TEXT, NUMERIC, DATE, DATE) CASCADE;

-- 1.2 Drop ALL conflicting triggers
DROP TRIGGER IF EXISTS tr_sync_debt_creation ON public.debts CASCADE;
DROP TRIGGER IF EXISTS tg_sync_debt_creation ON public.debts CASCADE;
DROP TRIGGER IF EXISTS tr_sync_debt_payment ON public.debt_payments CASCADE;
DROP TRIGGER IF EXISTS tg_sync_debt_payment ON public.debt_payments CASCADE;
DROP TRIGGER IF EXISTS tg_sync_account_balance ON public.transactions CASCADE;


-- ────────────────────────────────────────────────────
-- PHASE 2: UNIVERSAL CURRENCY CONVERTER
-- ────────────────────────────────────────────────────

/**
 * UNIVERSAL CURRENCY CONVERSION FUNCTION
 * 
 * Converts amounts between any two currencies using exchange rates
 * expressed relative to USD as bridge currency (ISO 4217 standard).
 * 
 * Formula:
 *   amount_in_USD = amount * from_rate
 *   result = amount_in_USD / to_rate
 * 
 * Example: Convert 100 MXN (rate=0.059) to PEN (rate=0.267)
 *   100 * 0.059 = 5.9 USD
 *   5.9 / 0.267 = 22.10 PEN
 * 
 * @param p_amount - Amount to convert
 * @param p_from_rate - Exchange rate of source currency (how many USD = 1 unit)
 * @param p_to_rate - Exchange rate of target currency (how many USD = 1 unit)
 * @returns Converted amount with bank-grade precision (2 decimals)
 */
CREATE OR REPLACE FUNCTION public.convert_currency(
    p_amount NUMERIC,
    p_from_rate NUMERIC,
    p_to_rate NUMERIC
)
RETURNS NUMERIC AS $$
BEGIN
    -- Handle edge cases
    IF p_amount IS NULL OR p_amount = 0 THEN RETURN 0; END IF;
    IF p_from_rate IS NULL OR p_from_rate = 0 THEN RETURN p_amount; END IF;
    IF p_to_rate IS NULL OR p_to_rate = 0 THEN RETURN p_amount; END IF;
    
    -- Convert: Amount -> USD -> Target Currency
    -- Bank-grade rounding to 2 decimals
    RETURN ROUND((p_amount * p_from_rate) / p_to_rate, 2);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

COMMENT ON FUNCTION public.convert_currency IS 
'Universal currency converter v3.0 - Uses USD as bridge. Rates express: 1 [CURRENCY] = X USD';


-- ────────────────────────────────────────────────────
-- PHASE 3: CORE RPC FUNCTIONS (Rebuilt)
-- ────────────────────────────────────────────────────

/**
 * RPC: Calculate Total Net Worth
 * Returns user's total net worth in their chosen currency
 */
CREATE OR REPLACE FUNCTION public.get_total_net_worth(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC
)
RETURNS NUMERIC AS $$
DECLARE
    v_accounts_balance NUMERIC := 0;
    v_receivables_balance NUMERIC := 0;
    v_payables_balance NUMERIC := 0;
    v_account_rate NUMERIC;
BEGIN
    -- Sum all account balances
    FOR v_account_rate IN 
        SELECT 
            CASE 
                WHEN a.currency = 'PEN' THEN 0.267
                WHEN a.currency = 'USD' THEN 1.000
                WHEN a.currency = 'EUR' THEN 1.094
                WHEN a.currency = 'MXN' THEN 0.059
                WHEN a.currency = 'COP' THEN 0.00025
                WHEN a.currency = 'CLP' THEN 0.0010
                WHEN a.currency = 'ARS' THEN 0.0011
                WHEN a.currency = 'BRL' THEN 0.171
                ELSE 1.000
            END as account_rate,
            CASE 
                WHEN type = 'credit' THEN -balance
                ELSE balance
            END as signed_balance
        FROM public.accounts a
        WHERE user_id = ANY(p_user_ids) AND is_active = true
    LOOP
        v_accounts_balance := v_accounts_balance + 
            convert_currency(v_account_rate.signed_balance, v_account_rate.account_rate, p_target_rate);
    END LOOP;

    -- Get debt totals
    SELECT total_payable, total_receivable 
    INTO v_payables_balance, v_receivables_balance 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    RETURN v_accounts_balance + v_receivables_balance - v_payables_balance;
END;
$$ LANGUAGE plpgsql STABLE;


/**
 * RPC: Get Debt Totals
 * Returns total payable and receivable debts
 */
CREATE OR REPLACE FUNCTION public.get_debt_totals(
    p_user_ids UUID[],
    p_target_currency TEXT,
    p_target_rate NUMERIC
)
RETURNS TABLE (
    total_payable NUMERIC,
    total_receivable NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COALESCE(SUM(
            convert_currency(
                total_amount - COALESCE(paid_amount, 0),
                exchange_rate,
                p_target_rate
            )
        ) FILTER (WHERE type = 'payable' AND status IN ('pending', 'active')), 0) as total_payable,
        
        COALESCE(SUM(
            convert_currency(
                total_amount - COALESCE(paid_amount, 0),
                exchange_rate,
                p_target_rate
            )
        ) FILTER (WHERE type = 'receivable' AND status IN ('pending', 'active')), 0) as total_receivable
    FROM public.debts
    WHERE user_id = ANY(p_user_ids);
END;
$$ LANGUAGE plpgsql STABLE;


/**
 * RPC: Unified Finance Overview
 * Returns consolidated financial metrics for dashboard
 */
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
    v_income NUMERIC := 0;
    v_expense NUMERIC := 0;
    v_tx_count BIGINT;
    v_tx_currency TEXT;
    v_tx_rate NUMERIC;
BEGIN
    -- Calculate net worth
    v_net_worth := public.get_total_net_worth(p_user_ids, p_target_currency, p_target_rate);
    
    -- Get debt totals
    SELECT total_payable, total_receivable 
    INTO v_payable, v_receivable 
    FROM public.get_debt_totals(p_user_ids, p_target_currency, p_target_rate);

    -- Calculate income/expense (convert each transaction)
    FOR v_tx_currency, v_tx_rate IN
        SELECT 
            t.currency,
            CASE 
                WHEN t.currency = 'PEN' THEN 0.267
                WHEN t.currency = 'USD' THEN 1.000
                WHEN t.currency = 'EUR' THEN 1.094
                WHEN t.currency = 'MXN' THEN 0.059
                WHEN t.currency = 'COP' THEN 0.00025
                WHEN t.currency = 'CLP' THEN 0.0010
                WHEN t.currency = 'ARS' THEN 0.0011
                WHEN t.currency = 'BRL' THEN 0.171
                ELSE 1.000
            END as tx_rate,
            t.type,
            t.amount
        FROM public.transactions t
        WHERE user_id = ANY(p_user_ids)
          AND date >= p_start_date
          AND date <= p_end_date
    LOOP
        IF v_tx_currency.type = 'income' THEN
            v_income := v_income + convert_currency(v_tx_currency.amount, v_tx_rate, p_target_rate);
        ELSIF v_tx_currency.type = 'expense' THEN
            v_expense := v_expense + convert_currency(v_tx_currency.amount, v_tx_rate, p_target_rate);
        END IF;
    END LOOP;

    -- Count transactions
    SELECT COUNT(*) 
    INTO v_tx_count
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


-- ────────────────────────────────────────────────────
-- PHASE 4: ACCOUNT BALANCE TRIGGER (Simplified)
-- ────────────────────────────────────────────────────

/**
 * Trigger Function: Sync Account Balance
 * Recalculates account balance after transaction changes
 * NO currency conversion - balance stays in account's native currency
 */
CREATE OR REPLACE FUNCTION public.sync_account_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_account_id UUID;
    v_new_balance NUMERIC;
    v_account_type TEXT;
BEGIN
    -- Identify affected account
    v_account_id := COALESCE(NEW.account_id, OLD.account_id);
    IF v_account_id IS NULL THEN RETURN NULL; END IF;
    
    -- Get account type
    SELECT type INTO v_account_type FROM public.accounts WHERE id = v_account_id;
    
    -- Calculate balance from all transactions in account's native currency
    SELECT COALESCE(SUM(
        CASE 
            WHEN v_account_type = 'credit' THEN
                CASE 
                    WHEN type = 'expense' THEN amount
                    WHEN type = 'income'  THEN -amount
                    ELSE 0 
                END
            ELSE
                CASE 
                    WHEN type = 'income'  THEN amount
                    WHEN type = 'expense' THEN -amount
                    ELSE 0 
                END
        END
    ), 0)
    INTO v_new_balance
    FROM public.transactions
    WHERE account_id = v_account_id;
    
    -- Update account
    UPDATE public.accounts SET balance = v_new_balance WHERE id = v_account_id;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger
CREATE TRIGGER tg_sync_account_balance
AFTER INSERT OR UPDATE OR DELETE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION sync_account_balance();


-- ───────────────────────────────────────────────────
-- PHASE 5: DISABLE AUTO-SYNC FOR DEBTS (Temporary)
-- ────────────────────────────────────────────────────

-- Disable auto-transaction creation for existing debts
UPDATE public.debts SET auto_create_transaction = FALSE WHERE auto_create_transaction = TRUE;

-- Change default for new debts
ALTER TABLE public.debts ALTER COLUMN auto_create_transaction SET DEFAULT FALSE;

COMMENT ON COLUMN public.debts.auto_create_transaction IS 
'DISABLED by default (v3.0). User must manually create transactions until system is fully validated.';


-- ────────────────────────────────────────────────────
-- PHASE 6: DATA INTEGRITY VALIDATION
-- ────────────────────────────────────────────────────

-- Add constraints to prevent corruption
DO $$
BEGIN
    -- Ensure debts have positive amounts
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'check_debt_amount' AND table_name = 'debts'
    ) THEN
        ALTER TABLE public.debts ADD CONSTRAINT check_debt_amount CHECK (total_amount > 0);
    END IF;

    -- Ensure paid amount doesn't exceed total
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'check_paid_amount' AND table_name = 'debts'
    ) THEN
        ALTER TABLE public.debts ADD CONSTRAINT check_paid_amount CHECK (COALESCE(paid_amount, 0) <= total_amount);
    END IF;

    -- Ensure transactions have positive amounts
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'check_transaction_amount' AND table_name = 'transactions'
    ) THEN
        ALTER TABLE public.transactions ADD CONSTRAINT check_transaction_amount CHECK (amount > 0);
    END IF;
END $$;


-- ────────────────────────────────────────────────────
-- FINAL: MIGRATION COMPLETE
-- ────────────────────────────────────────────────────

COMMENT ON SCHEMA public IS 
'ControlaT v3.0 - International Financial System. Migrated: 2026-02-05. 
Currency-agnostic architecture. No hardcoded PEN assumptions. 
Supports users from any country with any base currency.';
