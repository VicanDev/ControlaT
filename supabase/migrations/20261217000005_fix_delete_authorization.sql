-- Reject missing admin profiles and null targets before any deletion.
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
    IF target_user_id IS NULL OR (v_caller_id <> target_user_id AND v_is_admin IS NOT TRUE) THEN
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
