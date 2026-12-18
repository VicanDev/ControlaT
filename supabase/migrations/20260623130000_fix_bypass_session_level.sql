-- =====================================================
-- CONTROLAT - FIX BYPASS: Cambiar set_config a nivel de sesión
-- El bypass con is_local=true no estaba siendo reconocido por el trigger.
-- Cambiamos a is_local=false (nivel sesión) para garantizar que funcione.
-- =====================================================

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

    -- *** BYPASS de la ventana de mutación de 45 días ***
    -- is_local=FALSE → nivel de sesión, garantiza que el trigger lo lea correctamente
    PERFORM set_config('app.bypass_transaction_mutation_window', '1', false);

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

    -- Limpiar el bypass al terminar
    PERFORM set_config('app.bypass_transaction_mutation_window', '0', false);

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Permisos
REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
