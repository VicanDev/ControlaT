-- =====================================================
-- CONTROLAT - Función para auto-eliminación o admin-eliminación
-- Permite que un administrador borre otra cuenta o que el 
-- usuario borre su propia cuenta.
-- SECURITY DEFINER para poder eliminar de auth.users.
-- =====================================================

CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id UUID := auth.uid();
    v_is_admin BOOLEAN;
BEGIN
    -- Permitir borrado de transacciones antiguas
    PERFORM set_config('app.bypass_transaction_mutation_window', '1', true);

    -- Obtener si el usuario que llama es administrador
    SELECT is_admin INTO v_is_admin FROM public.profiles WHERE id = v_caller_id;

    -- Seguridad: usuario autenticado
    IF v_caller_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    -- Seguridad: solo el propio usuario o un administrador pueden eliminar la cuenta
    IF v_caller_id <> target_user_id AND NOT COALESCE(v_is_admin, false) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado. Se requieren permisos de administrador.');
    END IF;

    -- Eliminar datos en orden para no violar restricciones de clave foránea (FK safe)
    DELETE FROM public.debt_payments      WHERE debt_id IN (SELECT id FROM public.debts WHERE user_id = target_user_id);
    DELETE FROM public.debts              WHERE user_id = target_user_id;
    DELETE FROM public.transactions       WHERE user_id = target_user_id;
    DELETE FROM public.subscriptions      WHERE user_id = target_user_id;
    DELETE FROM public.budgets            WHERE user_id = target_user_id;
    DELETE FROM public.goals              WHERE user_id = target_user_id;
    DELETE FROM public.events             WHERE user_id = target_user_id;
    DELETE FROM public.shopping_items     WHERE list_id IN (SELECT id FROM public.shopping_lists WHERE user_id = target_user_id);
    DELETE FROM public.shopping_lists     WHERE user_id = target_user_id;
    DELETE FROM public.account_members    WHERE member_user_id = target_user_id OR account_owner_id = target_user_id;
    DELETE FROM public.accounts           WHERE user_id = target_user_id;
    DELETE FROM public.consents           WHERE user_id = target_user_id;
    DELETE FROM public.security_events    WHERE user_id = target_user_id;
    DELETE FROM public.ai_insights_cache  WHERE user_id = target_user_id;
    DELETE FROM public.ai_quota_log       WHERE user_id = target_user_id;
    
    -- Tablas adicionales que podrían dar problemas de FK
    DELETE FROM public.referral_rewards   WHERE referral_id IN (SELECT id FROM public.referrals WHERE referrer_id = target_user_id OR referred_id = target_user_id);
    DELETE FROM public.referrals          WHERE referrer_id = target_user_id OR referred_id = target_user_id;

    DELETE FROM public.profiles           WHERE id = target_user_id;

    -- Finalmente, eliminar usuario de auth.users (requiere SECURITY DEFINER)
    DELETE FROM auth.users WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Asegurarse de que cualquier usuario autenticado pueda llamar la función
-- (La seguridad interna de la función decidirá si tiene permiso)
REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
