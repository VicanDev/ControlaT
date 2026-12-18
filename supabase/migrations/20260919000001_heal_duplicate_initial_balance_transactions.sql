-- =====================================================
-- CONTROLAT - AUTO-HEAL: DUPLICATE INITIAL BALANCE TRANSACTIONS
-- Migration: 20260919000001_heal_duplicate_initial_balance_transactions.sql
-- Purpose: Purge redundant 'Saldo Inicial' transactions created alongside initial_balance
--          and recalculate exact balances for all accounts across the database.
-- =====================================================

-- 1. Eliminar transacciones redundantes de "Saldo Inicial"
--    que se crearon cuando la cuenta ya tenía su initial_balance registrado.
DELETE FROM public.transactions t
USING public.accounts a
WHERE t.account_id = a.id
  AND LOWER(TRIM(t.description)) = 'saldo inicial'
  AND a.initial_balance != 0
  AND ABS(t.amount - ABS(a.initial_balance)) < 0.01;

-- 2. Recalcular y nivelar saldos de todas las cuentas (Garantía de cuadre al centavo)
DO $$
DECLARE
    r RECORD;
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
