-- =====================================================
-- CONTROLAT - BANK-GRADE PRECISION ENGINE
-- Migration: 20260204000000_bank_grade_precision.sql
-- =====================================================

-- 1. Helper Function: Convert Amount with Precision
-- Handles different currencies between transactions and accounts/targets
CREATE OR REPLACE FUNCTION public.fn_convert_amount(
    p_amount NUMERIC,
    p_from_currency TEXT,
    p_to_currency TEXT,
    p_exchange_rate NUMERIC DEFAULT 1
)
RETURNS NUMERIC AS $$
BEGIN
    -- If same currency, return original amount
    IF p_from_currency = p_to_currency THEN
        RETURN p_amount;
    END IF;

    -- Conversion Logic:
    -- If transaction is in USD and account is in PEN, rate is usually 3.75.
    -- Amount_PEN = Amount_USD * ExchangeRate
    -- We use exchange_rate stored in the transaction as the "Truth" for that point in time.
    RETURN p_amount * COALESCE(p_exchange_rate, 1);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 2. Improved Account Balance Sync Trigger
-- Now handles Multi-Currency correctly
CREATE OR REPLACE FUNCTION public.fn_sync_account_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_account_id UUID;
    v_account_currency TEXT;
    v_account_type TEXT;
    v_new_balance NUMERIC;
BEGIN
    -- Identify the account
    v_account_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.account_id ELSE NEW.account_id END;
    IF v_account_id IS NULL THEN RETURN NULL; END IF;

    -- Get account metadata
    SELECT currency, type INTO v_account_currency, v_account_type 
    FROM public.accounts WHERE id = v_account_id;

    -- Calculate balance by summing all transactions with conversion
    SELECT COALESCE(SUM(
        CASE 
            WHEN v_account_type = 'credit' THEN
                -- Credit: Debt = Expenses - Payments
                CASE 
                    WHEN type = 'expense' THEN fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                    WHEN type = 'income'  THEN -fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                    ELSE 0 
                END
            ELSE
                -- Regular: Balance = Income - Expenses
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

    -- Update account balance
    UPDATE public.accounts SET balance = v_new_balance WHERE id = v_account_id;

    -- Handle moving transactions between accounts
    IF (TG_OP = 'UPDATE' AND OLD.account_id IS DISTINCT FROM NEW.account_id) THEN
        -- Recursive call to self for the old account? No, just run the same logic.
        -- We trigger it again by calculating for OLD.account_id.
        SELECT currency, type INTO v_account_currency, v_account_type 
        FROM public.accounts WHERE id = OLD.account_id;

        SELECT COALESCE(SUM(
            CASE 
                WHEN v_account_type = 'credit' THEN
                    CASE WHEN type = 'expense' THEN fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                         WHEN type = 'income'  THEN -fn_convert_amount(amount, currency, v_account_currency, exchange_rate) ELSE 0 END
                ELSE
                    CASE WHEN type = 'income'  THEN fn_convert_amount(amount, currency, v_account_currency, exchange_rate)
                         WHEN type = 'expense' THEN -fn_convert_amount(amount, currency, v_account_currency, exchange_rate) ELSE 0 END
            END
        ), 0)
        INTO v_new_balance FROM public.transactions WHERE account_id = OLD.account_id;

        UPDATE public.accounts SET balance = v_new_balance WHERE id = OLD.account_id;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 3. Improved Monthly Snapshot Function
-- Now uses conversion for absolute historical accuracy
CREATE OR REPLACE FUNCTION public.create_monthly_snapshot(p_snapshot_date DATE)
RETURNS JSONB AS $$
DECLARE
    v_account_id UUID;
    v_account_curr TEXT;
    v_account_name TEXT;
    v_balance NUMERIC;
    v_count INT := 0;
BEGIN
    FOR v_account_id, v_account_curr, v_account_name IN 
        SELECT id, currency, name FROM public.accounts WHERE is_active = true 
    LOOP
        -- Re-calculate historical balance at snapshot date using conversion
        SELECT COALESCE(SUM(
            CASE 
                WHEN type = 'income' THEN fn_convert_amount(amount, currency, v_account_curr, exchange_rate)
                ELSE -fn_convert_amount(amount, currency, v_account_curr, exchange_rate)
            END
        ), 0)
        INTO v_balance
        FROM public.transactions
        WHERE account_id = v_account_id
        AND date <= p_snapshot_date;

        -- Store snapshot
        INSERT INTO public.account_snapshots (account_id, balance_at_snapshot, snapshot_date)
        VALUES (v_account_id, v_balance, p_snapshot_date)
        ON CONFLICT (account_id, snapshot_date) 
        DO UPDATE SET balance_at_snapshot = EXCLUDED.balance_at_snapshot, updated_at = now();
        
        v_count := v_count + 1;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true, 
        'count', v_count,
        'date', p_snapshot_date
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Bank-Grade Statistics RPC
-- Provides consolidated dashboard stats in a single currency, calculated on server
CREATE OR REPLACE FUNCTION public.get_bank_grade_stats(
    p_user_id UUID,
    p_start_date DATE,
    p_end_date DATE,
    p_target_currency TEXT DEFAULT 'PEN'
)
RETURNS TABLE (
    total_income NUMERIC,
    total_expense NUMERIC,
    balance NUMERIC,
    transaction_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    WITH family_member_ids AS (
        -- Include members of the same "family" group (for consistency with UI)
        SELECT am.member_user_id FROM public.account_members am WHERE am.account_owner_id = p_user_id
        UNION
        SELECT am.account_owner_id FROM public.account_members am WHERE am.member_user_id = p_user_id
        UNION
        SELECT p_user_id
    )
    SELECT 
        COALESCE(SUM(fn_convert_amount(amount, currency, p_target_currency, exchange_rate)) FILTER (WHERE type = 'income'), 0) as total_income,
        COALESCE(SUM(fn_convert_amount(amount, currency, p_target_currency, exchange_rate)) FILTER (WHERE type = 'expense'), 0) as total_expense,
        COALESCE(SUM(
            CASE WHEN type = 'income' THEN fn_convert_amount(amount, currency, p_target_currency, exchange_rate)
                 ELSE -fn_convert_amount(amount, currency, p_target_currency, exchange_rate) END
        ), 0) as balance,
        COUNT(*) as transaction_count
    FROM public.transactions
    WHERE user_id IN (SELECT * FROM family_member_ids)
    AND date BETWEEN p_start_date AND p_end_date;
END;
$$ LANGUAGE plpgsql STABLE;

-- 5. Automatic Debt-Transaction Synchronization
-- Add account_id to debt_payments for precise balance tracking
ALTER TABLE public.debt_payments ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id);

-- Ensures any payment on a debt automatically creates a transaction and updates balances
CREATE OR REPLACE FUNCTION public.fn_sync_debt_payment_to_transaction()
RETURNS TRIGGER AS $$
DECLARE
    v_debt RECORD;
    v_transaction_id UUID;
    v_tx_type TEXT;
    v_tx_desc TEXT;
    v_tx_category_id UUID;
BEGIN
    -- Get debt details
    SELECT * INTO v_debt FROM public.debts WHERE id = NEW.debt_id;
    
    -- Only sync if auto_create_transaction is enabled
    IF v_debt.auto_create_transaction = true THEN
        -- Determine transaction type based on debt type
        -- receivable: money lent to others. payment means they pay you (Income)
        -- payable: money owed to others. payment means you pay them (Expense)
        IF v_debt.type = 'receivable' THEN
            v_tx_type := 'income';
            v_tx_desc := 'Cobro de Deuda: ' || v_debt.person;
        ELSE
            v_tx_type := 'expense';
            v_tx_desc := 'Pago de Deuda: ' || v_debt.person;
        END IF;

        -- Try to find or use a "Loans/Préstamos" category if available
        SELECT id INTO v_tx_category_id FROM public.categories 
        WHERE name IN ('Préstamos', 'Deudas', 'Préstamos y Créditos') 
        LIMIT 1;

        -- Create the linked transaction
        INSERT INTO public.transactions (
            user_id, account_id, amount, date, type, 
            description, category_id, currency, exchange_rate
        ) VALUES (
            v_debt.user_id, 
            COALESCE(NEW.account_id, (SELECT id FROM public.accounts WHERE user_id = v_debt.user_id AND is_active = true ORDER BY created_at ASC LIMIT 1)),
            NEW.amount, 
            NEW.payment_date::date, 
            v_tx_type, 
            v_tx_desc, 
            v_tx_category_id,
            COALESCE(v_debt.currency, 'PEN'),
            COALESCE(v_debt.exchange_rate, 1)
        )
        RETURNING id INTO v_transaction_id;

        -- Link the newly created transaction to the payment
        NEW.linked_transaction_id := v_transaction_id;
    END IF;

    -- Automatically update debt totals/status
    UPDATE public.debts 
    SET 
        paid_amount = COALESCE(paid_amount, 0) + NEW.amount,
        status = CASE WHEN (COALESCE(paid_amount, 0) + NEW.amount) >= total_amount THEN 'paid' ELSE 'pending' END
    WHERE id = NEW.debt_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tg_sync_debt_payment ON public.debt_payments;
CREATE TRIGGER tg_sync_debt_payment
BEFORE INSERT ON public.debt_payments
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_debt_payment_to_transaction();

-- 6. Automatic Debt Creation Synchronization
-- Ensures any new debt automatically creates the initial transaction
CREATE OR REPLACE FUNCTION public.fn_sync_debt_creation_to_transaction()
RETURNS TRIGGER AS $$
DECLARE
    v_transaction_id UUID;
    v_tx_type TEXT;
    v_tx_desc TEXT;
    v_tx_category_id UUID;
BEGIN
    -- Only sync if auto_create_transaction is enabled
    IF NEW.auto_create_transaction = true AND NEW.linked_transaction_id IS NULL THEN
        -- Determine transaction type based on debt type
        -- receivable: money you lent. (Expense)
        -- payable: money you borrowed. (Income)
        IF NEW.type = 'receivable' THEN
            v_tx_type := 'expense';
            v_tx_desc := 'Préstamo a ' || NEW.person;
        ELSE
            v_tx_type := 'income';
            v_tx_desc := 'Préstamo de ' || NEW.person;
        END IF;

        -- Try to find or use a "Loans/Préstamos" category
        SELECT id INTO v_tx_category_id FROM public.categories 
        WHERE name IN ('Préstamos', 'Deudas', 'Préstamos y Créditos') 
        LIMIT 1;

        -- Create the linked transaction
        INSERT INTO public.transactions (
            user_id, account_id, amount, date, type, 
            description, category_id, currency, exchange_rate
        ) VALUES (
            NEW.user_id, 
            (SELECT id FROM public.accounts WHERE user_id = NEW.user_id AND is_active = true ORDER BY created_at ASC LIMIT 1),
            NEW.total_amount, 
            NEW.created_at::date, 
            v_tx_type, 
            v_tx_desc, 
            v_tx_category_id,
            COALESCE(NEW.currency, 'PEN'),
            COALESCE(NEW.exchange_rate, 1)
        )
        RETURNING id INTO v_transaction_id;

        -- Link the newly created transaction to the debt
        NEW.linked_transaction_id := v_transaction_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tg_sync_debt_creation ON public.debts;
CREATE TRIGGER tg_sync_debt_creation
BEFORE INSERT ON public.debts
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_debt_creation_to_transaction();


