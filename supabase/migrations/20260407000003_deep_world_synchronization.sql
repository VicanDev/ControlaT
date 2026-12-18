-- Fix: Deep World Synchronization (Massive Promotion to Joint World)
-- Migration: 20260407000003_deep_world_synchronization.sql

-- 1. Promover CUENTAS al mundo mancomunado
SELECT set_config('app.bypass_transaction_mutation_window', '1', true);

-- Si el usuario tiene una relación activa, todas sus cuentas (Efectivo, Ahorros, Tarjetas) se vuelven visibles.
UPDATE public.accounts
SET world = 'joint'
WHERE user_id IN (
    SELECT account_owner_id FROM public.account_members WHERE status = 'active'
    UNION
    SELECT member_user_id FROM public.account_members WHERE status = 'active'
);

-- 2. Promover DEUDAS al mundo mancomunado
-- Sincronizamos las deudas para que sigan el mundo de la cuenta a la que pertenecen.
UPDATE public.debts d
SET world = a.world
FROM public.accounts a
WHERE d.account_id = a.id
AND d.world != a.world;

-- 3. Promover TRANSACCIONES al mundo mancomunado
-- Sincronizamos todo el historial de transacciones para que aparezca en el tablero compartido.
ALTER TABLE public.transactions DISABLE TRIGGER USER;

UPDATE public.transactions t
SET world = a.world
FROM public.accounts a
WHERE t.account_id = a.id
AND t.world != a.world;

ALTER TABLE public.transactions ENABLE TRIGGER USER;

-- 4. Asegurar que el motor de sincronización herede el mundo a futuro (Refuerzo)
CREATE OR REPLACE FUNCTION public.fn_sync_cc_to_debt()
RETURNS TRIGGER AS $$
DECLARE
    v_debt_id UUID;
    v_person_name TEXT;
BEGIN
    IF NEW.type != 'credit' THEN RETURN NEW; END IF;
    SELECT id INTO v_debt_id FROM public.debts WHERE account_id = NEW.id LIMIT 1;

    IF v_debt_id IS NULL AND NEW.balance > 0 THEN
        v_person_name := 'Tarjeta: ' || NEW.name;
        INSERT INTO public.debts (
            user_id, person, total_amount, paid_amount, type, status,
            currency, exchange_rate, account_id, is_bank_debt,
            description, start_date, auto_create_transaction, world
        ) VALUES (
            NEW.user_id, v_person_name, NEW.balance, 0, 'payable', 'active',
            NEW.currency, 1.0, NEW.id, TRUE,
            'Sincronización automática de Tarjeta de Crédito', CURRENT_DATE, FALSE, NEW.world
        );
    ELSIF v_debt_id IS NOT NULL THEN
        UPDATE public.debts SET 
            total_amount = GREATEST(NEW.balance, 0), 
            world = NEW.world, -- Herencia crucial
            status = CASE WHEN NEW.balance <= 0 THEN 'paid' ELSE 'active' END
        WHERE id = v_debt_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
