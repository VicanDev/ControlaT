-- Trigger to recalculate balance when initial_balance is updated

CREATE OR REPLACE FUNCTION public.fn_update_balance_on_initial_change()
RETURNS TRIGGER AS $$
DECLARE
    v_transaction_sum NUMERIC;
    v_new_balance NUMERIC;
BEGIN
    -- Only proceed if initial_balance changed
    IF OLD.initial_balance IS NOT DISTINCT FROM NEW.initial_balance THEN
        RETURN NEW;
    END IF;

    -- Calculate sum of transactions for this account
    SELECT COALESCE(SUM(
        CASE 
            WHEN NEW.type = 'credit' THEN
                CASE 
                    WHEN type = 'expense' THEN fn_convert_amount(amount, currency, NEW.currency, exchange_rate)
                    WHEN type = 'income'  THEN -fn_convert_amount(amount, currency, NEW.currency, exchange_rate)
                    ELSE 0 
                END
            ELSE
                CASE 
                    WHEN type = 'income'  THEN fn_convert_amount(amount, currency, NEW.currency, exchange_rate)
                    WHEN type = 'expense' THEN -fn_convert_amount(amount, currency, NEW.currency, exchange_rate)
                    ELSE 0 
                END
        END
    ), 0)
    INTO v_transaction_sum
    FROM public.transactions
    WHERE account_id = NEW.id;

    -- Update the balance
    NEW.balance := COALESCE(NEW.initial_balance, 0) + v_transaction_sum;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_update_balance_on_initial_change ON public.accounts;

CREATE TRIGGER tr_update_balance_on_initial_change
BEFORE UPDATE ON public.accounts
FOR EACH ROW
EXECUTE FUNCTION public.fn_update_balance_on_initial_change();

-- Manual recalculation for the specific account
UPDATE public.accounts 
SET balance = COALESCE(initial_balance, 0) + (
    SELECT COALESCE(SUM(
        CASE 
            WHEN accounts.type = 'credit' THEN
                CASE 
                    WHEN t.type = 'expense' THEN fn_convert_amount(t.amount, t.currency, accounts.currency, t.exchange_rate)
                    WHEN t.type = 'income'  THEN -fn_convert_amount(t.amount, t.currency, accounts.currency, t.exchange_rate)
                    ELSE 0 
                END
            ELSE
                CASE 
                    WHEN t.type = 'income'  THEN fn_convert_amount(t.amount, t.currency, accounts.currency, t.exchange_rate)
                    WHEN t.type = 'expense' THEN -fn_convert_amount(t.amount, t.currency, accounts.currency, t.exchange_rate)
                    ELSE 0 
                END
        END
    ), 0)
    FROM public.transactions t
    WHERE t.account_id = accounts.id
)
WHERE initial_balance > 0;
