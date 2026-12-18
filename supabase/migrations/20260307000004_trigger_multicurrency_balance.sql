-- =====================================================
-- CONTROLAT - Trigger de balance multi-moneda (P0 Currency Refactor)
-- Migration: 20260307000004_trigger_multicurrency_balance.sql
-- Purpose: Restore conversion by transaction currency + exchange_rate so that
--          amount is always "original" in transaction currency; balance uses
--          fn_convert_tx_to_account(amount, currency, account_currency, exchange_rate).
--          Keeps initial_balance from 20260207000009.
-- =====================================================

-- 1. Helper: convert transaction amount to account currency
--    Same semantics as bank_grade: amount in tx currency; if same currency return amount; else amount * exchange_rate.
CREATE OR REPLACE FUNCTION public.fn_convert_tx_to_account(
    p_amount NUMERIC,
    p_tx_currency TEXT,
    p_account_currency TEXT,
    p_exchange_rate NUMERIC DEFAULT 1
)
RETURNS NUMERIC AS $$
BEGIN
    IF p_tx_currency IS NULL OR p_account_currency IS NULL THEN
        RETURN COALESCE(p_amount, 0) * COALESCE(p_exchange_rate, 1);
    END IF;
    IF UPPER(TRIM(p_tx_currency)) = UPPER(TRIM(p_account_currency)) THEN
        RETURN COALESCE(p_amount, 0);
    END IF;
    RETURN COALESCE(p_amount, 0) * COALESCE(p_exchange_rate, 1);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 2. Balance trigger: initial_balance + sum of transactions converted to account currency
CREATE OR REPLACE FUNCTION public.fn_sync_account_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_account_id UUID;
    v_account_currency TEXT;
    v_account_type TEXT;
    v_initial_balance NUMERIC;
    v_transaction_sum NUMERIC;
    v_new_balance NUMERIC;
BEGIN
    IF (TG_OP = 'DELETE') THEN
        v_account_id := OLD.account_id;
    ELSE
        v_account_id := NEW.account_id;
    END IF;

    IF v_account_id IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT currency, type, COALESCE(initial_balance, 0)
    INTO v_account_currency, v_account_type, v_initial_balance
    FROM public.accounts WHERE id = v_account_id;

    SELECT COALESCE(SUM(
        CASE
            WHEN v_account_type = 'credit' THEN
                CASE
                    WHEN type = 'expense' THEN  public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                    WHEN type = 'income'  THEN -public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                    ELSE 0
                END
            ELSE
                CASE
                    WHEN type = 'income'  THEN public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                    WHEN type = 'expense' THEN -public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                    ELSE 0
                END
        END
    ), 0)
    INTO v_transaction_sum
    FROM public.transactions
    WHERE account_id = v_account_id;

    v_new_balance := v_initial_balance + v_transaction_sum;

    UPDATE public.accounts
    SET balance = v_new_balance
    WHERE id = v_account_id;

    IF (TG_OP = 'UPDATE' AND OLD.account_id IS DISTINCT FROM NEW.account_id AND OLD.account_id IS NOT NULL) THEN
        SELECT currency, type, COALESCE(initial_balance, 0)
        INTO v_account_currency, v_account_type, v_initial_balance
        FROM public.accounts WHERE id = OLD.account_id;

        SELECT COALESCE(SUM(
            CASE
                WHEN v_account_type = 'credit' THEN
                    CASE WHEN type = 'expense' THEN  public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                         WHEN type = 'income'  THEN -public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                         ELSE 0 END
                ELSE
                    CASE WHEN type = 'income'  THEN public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                         WHEN type = 'expense' THEN -public.fn_convert_tx_to_account(amount, currency, v_account_currency, exchange_rate)
                         ELSE 0 END
            END
        ), 0)
        INTO v_transaction_sum
        FROM public.transactions
        WHERE account_id = OLD.account_id;

        UPDATE public.accounts
        SET balance = v_initial_balance + v_transaction_sum
        WHERE id = OLD.account_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 3. One-time heal: recalc all account balances with conversion (handles legacy rows where currency may be NULL)
DO $$
DECLARE
    r RECORD;
    v_initial NUMERIC;
    v_tx_sum NUMERIC;
BEGIN
    FOR r IN SELECT id, currency, type, COALESCE(initial_balance, 0) AS initial_val FROM public.accounts LOOP
        IF r.type = 'credit' THEN
            SELECT COALESCE(SUM(
                CASE WHEN t.type = 'expense' THEN public.fn_convert_tx_to_account(t.amount, t.currency, r.currency, COALESCE(t.exchange_rate, 1))
                     WHEN t.type = 'income'  THEN -public.fn_convert_tx_to_account(t.amount, t.currency, r.currency, COALESCE(t.exchange_rate, 1))
                     ELSE 0 END
            ), 0) INTO v_tx_sum
            FROM public.transactions t WHERE t.account_id = r.id;
        ELSE
            SELECT COALESCE(SUM(
                CASE WHEN t.type = 'income'  THEN public.fn_convert_tx_to_account(t.amount, t.currency, r.currency, COALESCE(t.exchange_rate, 1))
                     WHEN t.type = 'expense' THEN -public.fn_convert_tx_to_account(t.amount, t.currency, r.currency, COALESCE(t.exchange_rate, 1))
                     ELSE 0 END
            ), 0) INTO v_tx_sum
            FROM public.transactions t WHERE t.account_id = r.id;
        END IF;

        UPDATE public.accounts
        SET balance = r.initial_val + v_tx_sum
        WHERE id = r.id;
    END LOOP;
END $$;
