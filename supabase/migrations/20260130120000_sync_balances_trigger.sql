-- Function to Recalculate Account Balance
CREATE OR REPLACE FUNCTION public.fn_sync_account_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_account_id UUID;
    v_account_type TEXT;
    v_new_balance NUMERIC;
BEGIN
    -- Determine which account to update
    IF (TG_OP = 'DELETE') THEN
        v_account_id := OLD.account_id;
    ELSE
        v_account_id := NEW.account_id;
    END IF;

    -- Exit if no account_id (should not happen with constraints)
    IF v_account_id IS NULL THEN
        RETURN NULL;
    END IF;

    -- Get account type
    SELECT type INTO v_account_type FROM public.accounts WHERE id = v_account_id;

    -- Calculate Balance based on Account Type
    IF v_account_type = 'credit' THEN
        -- Credit Card: Balance = Total Debt (Expenses - Income/Payments)
        SELECT COALESCE(SUM(
            CASE 
                WHEN type = 'expense' THEN amount 
                WHEN type = 'income' THEN -amount 
                ELSE 0 
            END), 0)
        INTO v_new_balance
        FROM public.transactions
        WHERE account_id = v_account_id;
    ELSE
        -- Debit/Cash/Savings: Balance = Money Available (Income - Expenses)
        SELECT COALESCE(SUM(
            CASE 
                WHEN type = 'income' THEN amount 
                WHEN type = 'expense' THEN -amount 
                ELSE 0 
            END), 0)
        INTO v_new_balance
        FROM public.transactions
        WHERE account_id = v_account_id;
    END IF;

    -- Update the account record
    UPDATE public.accounts
    SET balance = v_new_balance
    WHERE id = v_account_id;

    -- If UPDATE changed account_id, also update the OLD account
    IF (TG_OP = 'UPDATE' AND OLD.account_id <> NEW.account_id) THEN
        -- Logic for OLD account account type
        SELECT type INTO v_account_type FROM public.accounts WHERE id = OLD.account_id;
        
        IF v_account_type = 'credit' THEN
            SELECT COALESCE(SUM(CASE WHEN type = 'expense' THEN amount WHEN type = 'income' THEN -amount ELSE 0 END), 0)
            INTO v_new_balance FROM public.transactions WHERE account_id = OLD.account_id;
        ELSE
            SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0)
            INTO v_new_balance FROM public.transactions WHERE account_id = OLD.account_id;
        END IF;

        UPDATE public.accounts SET balance = v_new_balance WHERE id = OLD.account_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger to execute the function on any transaction change
DROP TRIGGER IF EXISTS tg_sync_balance_on_transaction ON public.transactions;
CREATE TRIGGER tg_sync_balance_on_transaction
AFTER INSERT OR UPDATE OR DELETE ON public.transactions
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_account_balance();

-- Initial sync to fix existing discrepancies
DO $$
DECLARE
    acc record;
    new_bal numeric;
BEGIN
    FOR acc IN SELECT * FROM public.accounts LOOP
        IF acc.type = 'credit' THEN
            SELECT COALESCE(SUM(CASE WHEN type = 'expense' THEN amount WHEN type = 'income' THEN -amount ELSE 0 END), 0)
            INTO new_bal FROM public.transactions WHERE account_id = acc.id;
        ELSE
            SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0)
            INTO new_bal FROM public.transactions WHERE account_id = acc.id;
        END IF;
        UPDATE public.accounts SET balance = new_bal WHERE id = acc.id;
    END LOOP;
END $$;
