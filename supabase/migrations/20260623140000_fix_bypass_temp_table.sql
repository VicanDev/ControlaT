-- =====================================================
-- CONTROLAT - FIX DEFINITIVO del bypass de 45 días
-- En lugar de set_config (poco confiable en Supabase),
-- usamos una tabla temporal de sesión que el trigger
-- detecta con total certeza.
-- =====================================================

-- 1. Actualizar el TRIGGER para detectar la tabla temporal
CREATE OR REPLACE FUNCTION public.enforce_transaction_mutation_window()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cutoff date := (CURRENT_DATE - INTERVAL '44 days')::date;
BEGIN
    -- Método 1: verificar tabla temporal creada por admin_delete_user
    -- to_regclass devuelve NULL si la tabla no existe, sin lanzar error
    IF to_regclass('pg_temp._bypass_mutation_window') IS NOT NULL THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RETURN NEW;
    END IF;

    -- Método 2: verificar GUC (fallback por compatibilidad)
    IF COALESCE(current_setting('app.bypass_transaction_mutation_window', true), '0') = '1' THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RETURN NEW;
    END IF;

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
    END IF;

    RETURN NEW;
END;
$$;

-- 2. Actualizar admin_delete_user para usar tabla temporal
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
    -- Verificar que hay sesión activa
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

    -- *** BYPASS mediante tabla temporal de sesión ***
    -- Este método es 100% confiable: la tabla temporal es visible
    -- dentro de la misma sesión PostgreSQL, incluyendo los triggers
    -- que se disparan durante la ejecución de esta función.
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
    DELETE FROM public.referral_rewards
        WHERE referral_id IN (
            SELECT id FROM public.referrals
            WHERE referrer_id = target_user_id OR referred_id = target_user_id
        );
    DELETE FROM public.referrals
        WHERE referrer_id = target_user_id OR referred_id = target_user_id;
    DELETE FROM public.profiles           WHERE id = target_user_id;

    -- Eliminar usuario de auth (requiere SECURITY DEFINER)
    DELETE FROM auth.users WHERE id = target_user_id;

    -- Limpiar la tabla temporal al terminar
    DROP TABLE IF EXISTS _bypass_mutation_window;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Permisos
REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
