-- =====================================================
-- CONTROLAT - Consolidar Triggers de Bloqueo de Período Cerrado
-- Migration: 20260623150000_consolidate_transaction_locks.sql
-- =====================================================

-- 1. Eliminar el trigger duplicado y su función de la base de datos
DROP TRIGGER IF EXISTS trg_check_transaction_lock ON public.transactions;
DROP FUNCTION IF EXISTS public.check_transaction_lock();

-- 2. Actualizar la función del trigger principal (enforce_transaction_mutation_window)
-- para unificar toda la lógica (INSERT, UPDATE, DELETE) y asegurar el bypass.
CREATE OR REPLACE FUNCTION public.enforce_transaction_mutation_window()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cutoff date := (CURRENT_DATE - INTERVAL '44 days')::date;
BEGIN
    -- Bypass Método A: Verificar tabla temporal en el esquema actual de sesión (100% fiable e independiente de search_path)
    IF pg_my_temp_schema() <> 0 THEN
        IF EXISTS (
            SELECT 1 
            FROM pg_class 
            WHERE relname = '_bypass_mutation_window' 
              AND relnamespace = pg_my_temp_schema()
        ) THEN
            IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
            RETURN NEW;
        END IF;
    END IF;

    -- Bypass Método B: Verificar GUC a nivel de sesión/transacción
    IF COALESCE(current_setting('app.bypass_transaction_mutation_window', true), '0') = '1' THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RETURN NEW;
    END IF;

    -- Lógica de negocio para período cerrado (45 días corte)
    IF TG_OP = 'DELETE' THEN
        IF OLD.date < v_cutoff THEN
            RAISE EXCEPTION '⛔ ERROR DE SEGURIDAD: Periodo Cerrado. No se pueden modificar ni eliminar transacciones con más de 45 días de antigüedad (Fecha corte: %). Contacte a soporte si es un error crítico.', v_cutoff;
        END IF;
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.date < v_cutoff THEN
            RAISE EXCEPTION '⛔ ERROR DE SEGURIDAD: Periodo Cerrado. No se pueden modificar ni eliminar transacciones con más de 45 días de antigüedad (Fecha corte: %). Contacte a soporte si es un error crítico.', v_cutoff;
        END IF;
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        -- Anti-datado excesivo (impedir registros en periodos ya cerrados)
        IF NEW.date < v_cutoff THEN
             RAISE EXCEPTION '⛔ ERROR DE SEGURIDAD: No se pueden registrar transacciones en periodos contables ya cerrados (> 45 días).';
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

-- Re-registrar el trigger principal para contemplar INSERT, UPDATE y DELETE
DROP TRIGGER IF EXISTS tr_enforce_transaction_mutation_window ON public.transactions;
CREATE TRIGGER tr_enforce_transaction_mutation_window
    BEFORE INSERT OR UPDATE OR DELETE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_transaction_mutation_window();

COMMENT ON FUNCTION public.enforce_transaction_mutation_window() IS
    'Unifica la validación de periodo cerrado (45 días) para INSERT/UPDATE/DELETE con soporte confiable para bypass.';


-- 3. Actualizar la función admin_delete_user
-- Corrige nombres de columnas de tablas de referidos y limpia categorías compartidas.
CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id  UUID    := auth.uid();
    v_is_admin   BOOLEAN := false;
BEGIN
    -- Verificar autenticación
    IF v_caller_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    -- Verificar si el llamante es administrador
    SELECT COALESCE(is_admin, false) INTO v_is_admin
    FROM public.profiles
    WHERE id = v_caller_id;

    -- Solo el propio usuario O un administrador pueden eliminar la cuenta
    IF v_caller_id <> target_user_id AND NOT v_is_admin THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado. Se requieren permisos de administrador.');
    END IF;

    -- *** BYPASS DE RESTRICCIONES ***
    -- Establece tanto el parámetro GUC como la tabla temporal para garantizar el bypass
    PERFORM set_config('app.bypass_transaction_mutation_window', '1', true);
    
    CREATE TEMP TABLE IF NOT EXISTS _bypass_mutation_window (
        created_at timestamptz DEFAULT now()
    );
    INSERT INTO _bypass_mutation_window DEFAULT VALUES;

    -- Borrar datos en orden seguro (respetando claves foráneas)
    DELETE FROM public.debt_payments
        WHERE debt_id IN (SELECT id FROM public.debts WHERE user_id = target_user_id);
    DELETE FROM public.debts              WHERE user_id = target_user_id;
    DELETE FROM public.transactions       WHERE user_id = target_user_id;
    DELETE FROM public.subscriptions      WHERE user_id = target_user_id;
    DELETE FROM public.budgets            WHERE user_id = target_user_id;
    DELETE FROM public.goals              WHERE user_id = target_user_id;
    DELETE FROM public.events             WHERE user_id = target_user_id;
    DELETE FROM public.shopping_items
        WHERE list_id IN (SELECT id FROM public.shopping_lists WHERE user_id = target_user_id);
    DELETE FROM public.shopping_lists     WHERE user_id = target_user_id;
    DELETE FROM public.account_members    WHERE member_user_id = target_user_id OR account_owner_id = target_user_id;
    DELETE FROM public.accounts           WHERE user_id = target_user_id;
    DELETE FROM public.consents           WHERE user_id = target_user_id;
    DELETE FROM public.security_events    WHERE user_id = target_user_id;
    DELETE FROM public.ai_insights_cache  WHERE user_id = target_user_id;
    DELETE FROM public.ai_quota_log       WHERE user_id = target_user_id;
    
    -- Limpieza de referidos
    DELETE FROM public.referral_reward_claims WHERE user_id = target_user_id;
    DELETE FROM public.referral_rewards       WHERE user_id = target_user_id;
    DELETE FROM public.referrals              WHERE referrer_id = target_user_id OR referee_id = target_user_id;

    -- Reasignar categorías personalizadas si están siendo referenciadas por transacciones de otros usuarios
    UPDATE public.categories
    SET user_id = NULL
    WHERE user_id = target_user_id
      AND id IN (
          SELECT DISTINCT category_id 
          FROM public.transactions 
          WHERE category_id IS NOT NULL 
            AND user_id <> target_user_id
      );

    -- Borrar las categorías no compartidas de este usuario
    DELETE FROM public.categories WHERE user_id = target_user_id;

    -- Eliminar perfil de usuario
    DELETE FROM public.profiles           WHERE id = target_user_id;

    -- Eliminar usuario de auth (requiere SECURITY DEFINER)
    DELETE FROM auth.users WHERE id = target_user_id;

    -- Limpiar la tabla temporal al terminar
    DROP TABLE IF EXISTS _bypass_mutation_window;
    PERFORM set_config('app.bypass_transaction_mutation_window', '0', true);

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Permisos
REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
