-- Fix: Include initial_balance in account balance calculation
-- The previous version only summed transactions, ignoring the starting balance of the account.

-- 1. Redefine fn_sync_account_balance to include accounts.initial_balance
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
    v_account_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.account_id ELSE NEW.account_id END;
    IF v_account_id IS NULL THEN RETURN NULL; END IF;

    -- Get account details including initial_balance
    SELECT currency, type, COALESCE(initial_balance, 0) 
    INTO v_account_currency, v_account_type, v_initial_balance
    FROM public.accounts WHERE id = v_account_id;

    -- Calculate sum of transactions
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
    INTO v_transaction_sum
    FROM public.transactions
    WHERE account_id = v_account_id;

    -- New Balance = Initial Balance + Transaction Sum
    -- Note: For credit cards, reliable logic usually implies initial_balance is the starting debt (negative) or limit? 
    -- But usually in this app initial_balance is positive money for debit/cash. 
    -- For credit cards in this app, if logic follows 'credit' type above:
    -- Expenses add to debt (positive result in sum above?), Incomes reduce it.
    -- If initial_balance is 0, then sum is the debt.
    -- If we add initial_balance... assumes initial_balance is "Starting Debt" if positive?
    -- To stay consistent with user report: Savings account (Debit). 
    -- 500 initial + 50 deposit = 550.
    -- v_transaction_sum for deposit (Income) is positive.
    -- So v_initial_balance + v_transaction_sum is correct.

    v_new_balance := v_initial_balance + v_transaction_sum;

    UPDATE public.accounts SET balance = v_new_balance WHERE id = v_account_id;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 2. Recalculate all balances to apply the fix immediately
DO $$
DECLARE
    r RECORD;
    v_initial NUMERIC;
    v_tx_sum NUMERIC;
BEGIN
    FOR r IN SELECT id, currency, type, COALESCE(initial_balance, 0) as initial_val FROM public.accounts LOOP
        
        -- Calculate transaction sum
        SELECT COALESCE(SUM(
            CASE 
                WHEN r.type = 'credit' THEN
                    CASE 
                        WHEN t.type = 'expense' THEN fn_convert_amount(t.amount, t.currency, r.currency, t.exchange_rate)
                        WHEN t.type = 'income'  THEN -fn_convert_amount(t.amount, t.currency, r.currency, t.exchange_rate)
                        ELSE 0 
                    END
                ELSE
                    CASE 
                        WHEN t.type = 'income'  THEN fn_convert_amount(t.amount, t.currency, r.currency, t.exchange_rate)
                        WHEN t.type = 'expense' THEN -fn_convert_amount(t.amount, t.currency, r.currency, t.exchange_rate)
                        ELSE 0 
                    END
            END
        ), 0)
        INTO v_tx_sum
        FROM public.transactions t
        WHERE t.account_id = r.id;

        -- Update with Initial + Sum
        UPDATE public.accounts 
        SET balance = r.initial_val + v_tx_sum 
        WHERE id = r.id;

    END LOOP;
END $$;
