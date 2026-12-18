-- =========================================================================
-- CONTROLAT - CASCADE SUBSCRIPTION UPDATES FOR JOINT ACCOUNTS
-- Regla: Si el Dueño pasa a Pro o Básico, el invitado automáticamente pasa a Básico.
--        Si el Dueño pasa a ControlaTodo, el invitado hereda ControlaTodo.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.admin_update_user_subscription(
    target_user_id UUID,
    p_tier TEXT,
    p_is_premium BOOLEAN,
    p_plan_type TEXT,
    p_end_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id    UUID    := auth.uid();
    v_is_admin     BOOLEAN := false;
    v_partner_id   UUID;
BEGIN
    -- 1. Validar que el llamante esté autenticado
    IF v_caller_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    -- 2. Validar dinámicamente que el usuario tenga rol de Administrador en su perfil
    SELECT COALESCE(is_admin, false) INTO v_is_admin
    FROM public.profiles
    WHERE id = v_caller_id;

    IF NOT v_is_admin THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado: Tu usuario no tiene rol de administrador (is_admin = true).');
    END IF;

    -- 3. Actualizar el perfil del usuario destino
    UPDATE public.profiles
    SET
        is_premium = p_is_premium,
        plan_type = p_plan_type,
        subscription_tier = p_tier,
        subscription_end_date = p_end_date
    WHERE id = target_user_id;

    -- 4. Cascada automática para parejas mancomunadas
    -- Si el usuario editado es el DUEÑO de una pareja activa:
    SELECT member_user_id INTO v_partner_id
    FROM public.account_members
    WHERE account_owner_id = target_user_id AND status = 'active'
    LIMIT 1;

    IF v_partner_id IS NOT NULL THEN
        IF p_is_premium = TRUE AND p_tier = 'controlatodo' THEN
            -- Dueño con ControlaTodo -> Invitado hereda ControlaTodo
            UPDATE public.profiles
            SET
                is_premium = TRUE,
                plan_type = p_plan_type,
                subscription_tier = 'controlatodo',
                subscription_end_date = p_end_date
            WHERE id = v_partner_id;
        ELSE
            -- Dueño pasa a Pro o Básico -> Invitado pasa a BÁSICO automáticamente
            UPDATE public.profiles
            SET
                is_premium = FALSE,
                plan_type = 'Free',
                subscription_tier = 'basic',
                subscription_end_date = NULL
            WHERE id = v_partner_id;
        END IF;
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Permisos de ejecución
REVOKE ALL ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ) TO authenticated;

-- Alineación inmediata para parejas actuales donde el dueño ya no es ControlaTodo
UPDATE public.profiles
SET is_premium = false,
    plan_type = 'Free',
    subscription_tier = 'basic',
    subscription_end_date = NULL
WHERE id IN (
    SELECT am.member_user_id
    FROM public.account_members am
    JOIN public.profiles owner ON owner.id = am.account_owner_id
    WHERE am.status = 'active'
      AND (
          owner.is_premium = false
          OR owner.subscription_tier != 'controlatodo'
          OR (owner.subscription_end_date IS NOT NULL AND owner.subscription_end_date <= NOW())
      )
      AND owner.plan_type != 'ETERNO'
      AND owner.is_admin = false
)
AND is_admin = false
AND plan_type != 'ETERNO';
