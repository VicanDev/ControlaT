-- =====================================================
-- CONTROLAT - Función para auto-eliminación de cuenta
-- El usuario puede borrar su propia cuenta desde la app.
-- SECURITY DEFINER para poder eliminar de auth.users.
-- =====================================================

DROP FUNCTION IF EXISTS public.admin_delete_user(UUID);

CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id UUID := auth.uid();
BEGIN
    -- Seguridad: solo el propio usuario puede eliminar su cuenta
    IF v_caller_id IS NULL OR v_caller_id <> target_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado');
    END IF;

    -- Eliminar datos en orden (FK safe)
    DELETE FROM public.debt_payments      WHERE debt_id IN (SELECT id FROM public.debts WHERE user_id = target_user_id);
    DELETE FROM public.debts              WHERE user_id = target_user_id;
    DELETE FROM public.transactions       WHERE user_id = target_user_id;
    DELETE FROM public.subscriptions      WHERE user_id = target_user_id;
    DELETE FROM public.budgets            WHERE user_id = target_user_id;
    DELETE FROM public.goals              WHERE user_id = target_user_id;
    DELETE FROM public.events             WHERE user_id = target_user_id;
    DELETE FROM public.shopping_lists     WHERE user_id = target_user_id;
    DELETE FROM public.account_members    WHERE member_user_id = target_user_id OR account_owner_id = target_user_id;
    DELETE FROM public.accounts           WHERE user_id = target_user_id;
    DELETE FROM public.consents           WHERE user_id = target_user_id;
    DELETE FROM public.security_events    WHERE user_id = target_user_id;
    DELETE FROM public.ai_insights_cache  WHERE user_id = target_user_id;
    DELETE FROM public.ai_quota_log       WHERE user_id = target_user_id;
    DELETE FROM public.profiles           WHERE id = target_user_id;

    -- Eliminar usuario de auth (requiere SECURITY DEFINER con acceso a auth schema)
    DELETE FROM auth.users WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Solo el propio usuario autenticado puede llamar esta función
REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
