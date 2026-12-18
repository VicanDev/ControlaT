-- =====================================================
-- CONTROLAT - TRANSACTIONS WORLD SEPARATION
-- Migration: 20260331000001_transactions_world_separation.sql
-- 
-- REGLAS DE NEGOCIO:
-- 1. Todas las transacciones existentes son world = 'personal' (default seguro)
-- 2. Las transacciones del mundo mancomunado se guardan con world = 'joint'
-- 3. REGLA ESPEJO DUAL: Si en el mundo mancomunado se usa una cuenta personal,
--    se crea automáticamente una copia espejo con world = 'personal'
--    para no perder el historial ni desbalancear las cuentas personales.
-- =====================================================

-- ───────────────────────────────────────────────────
-- 1. COLUMNA WORLD EN TRANSACTIONS
-- ───────────────────────────────────────────────────
ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS world TEXT NOT NULL DEFAULT 'personal'
    CONSTRAINT transactions_world_check CHECK (world IN ('personal', 'joint'));

-- Índice para acelerar queries filtradas por mundo
CREATE INDEX IF NOT EXISTS idx_transactions_world ON public.transactions(world);
CREATE INDEX IF NOT EXISTS idx_transactions_user_world ON public.transactions(user_id, world);

-- ───────────────────────────────────────────────────
-- 2. COLUMNA WORLD EN ACCOUNTS
-- (necesaria para que el trigger pueda saber si una cuenta es personal o mancomunada)
-- ───────────────────────────────────────────────────
ALTER TABLE public.accounts
    ADD COLUMN IF NOT EXISTS world TEXT NOT NULL DEFAULT 'personal'
    CONSTRAINT accounts_world_check CHECK (world IN ('personal', 'joint'));

CREATE INDEX IF NOT EXISTS idx_accounts_world ON public.accounts(world);

-- ───────────────────────────────────────────────────
-- 3. COLUMNA mirror_of EN TRANSACTIONS
-- Referencia al ID de la transacción original de la que se desprende el espejo.
-- Útil para tracear origen y evitar re-espejados en cascada.
-- ON DELETE CASCADE: si se borra la original, se borra también el espejo.
-- ───────────────────────────────────────────────────
ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS mirror_of UUID REFERENCES public.transactions(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_transactions_mirror_of ON public.transactions(mirror_of);

-- ───────────────────────────────────────────────────
-- 4. FUNCIÓN TRIGGER: Regla Espejo Dual
-- ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_mirror_joint_transaction()
RETURNS TRIGGER AS $$
DECLARE
    v_account_world TEXT;
BEGIN
    -- Solo actúa sobre transacciones del mundo mancomunado
    IF NEW.world <> 'joint' THEN
        RETURN NEW;
    END IF;

    -- Evitar recursión: no re-espejar un espejo
    IF NEW.mirror_of IS NOT NULL THEN
        RETURN NEW;
    END IF;

    -- Solo aplicar si hay una cuenta asociada
    IF NEW.account_id IS NOT NULL THEN
        -- Obtener el mundo de la cuenta usada
        SELECT world INTO v_account_world
        FROM public.accounts
        WHERE id = NEW.account_id;

        -- La cuenta es personal (o no tiene world definido): crear espejo en personal
        IF v_account_world IS NULL OR v_account_world = 'personal' THEN
            INSERT INTO public.transactions (
                user_id,
                type,
                amount,
                description,
                date,
                currency,
                exchange_rate,
                category_id,
                account_id,
                document_type,
                document_number,
                ruc,
                is_declared,
                fiscal_social_reason,
                fiscal_emission_date,
                world,
                mirror_of
            ) VALUES (
                NEW.user_id,
                NEW.type,
                NEW.amount,
                NEW.description,
                NEW.date,
                NEW.currency,
                NEW.exchange_rate,
                NEW.category_id,
                NEW.account_id,
                NEW.document_type,
                NEW.document_number,
                NEW.ruc,
                NEW.is_declared,
                NEW.fiscal_social_reason,
                NEW.fiscal_emission_date,
                'personal',  -- Mundo del espejo: siempre personal
                NEW.id       -- ID de la transacción original
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.fn_mirror_joint_transaction IS
'Regla Espejo Dual: al crear una transacción mancomunada usando una cuenta personal,
 se genera automáticamente una copia espejo en el mundo personal para mantener
 el balance correcto de las cuentas personales del usuario.';

-- ───────────────────────────────────────────────────
-- 5. TRIGGER en la tabla transactions
-- ───────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_mirror_joint_transaction ON public.transactions;
CREATE TRIGGER trg_mirror_joint_transaction
    AFTER INSERT ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_mirror_joint_transaction();

-- ───────────────────────────────────────────────────
-- 6. ACTUALIZAR RPC get_unified_finance_overview 
-- para que NO cuente transacciones espejo dos veces
-- (los espejos tienen mirror_of != null, ignorarlos en el mundo personal
--  ya NO aplica: el espejo ES la copia personal correcta, debe contarse)
-- No se necesita cambio al RPC ya que filtra por world correctamente.
-- ───────────────────────────────────────────────────

-- Verificación final (sin rows = todo OK)
DO $$
BEGIN
    RAISE NOTICE '[ControlaT] Migración de separación de mundos completada satisfactoriamente.';
    RAISE NOTICE '[ControlaT] - Columna world en transactions: OK (default: personal)';
    RAISE NOTICE '[ControlaT] - Columna world en accounts: OK (default: personal)';
    RAISE NOTICE '[ControlaT] - Columna mirror_of en transactions: OK';
    RAISE NOTICE '[ControlaT] - Trigger fn_mirror_joint_transaction: OK';
END;
$$;
