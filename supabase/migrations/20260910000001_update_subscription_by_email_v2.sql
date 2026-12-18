-- =========================================================================
-- CONTROLAT - UPDATE SUBSCRIPTION BY EMAIL (RPC DEFINITIVO)
-- Maneja compras de Lemon Squeezy y Mercado Pago
-- Asigna: is_premium, subscription_tier ('pro' | 'controlatodo'), plan_type, subscription_end_date
-- Cascada automática para cuentas mancomunadas
-- =========================================================================

-- 1. Eliminar versiones anteriores de la función
DROP FUNCTION IF EXISTS public.update_subscription_by_email(TEXT, TEXT, INT);

-- 2. Crear la función definitiva
CREATE OR REPLACE FUNCTION public.update_subscription_by_email(
    p_email     TEXT,
    p_plan_tier TEXT DEFAULT 'pro',
    p_months    INT DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_user_id    UUID;
    v_expires    TIMESTAMPTZ;
    v_tier       TEXT;
    v_plan_type  TEXT;
    v_partner_id UUID;
BEGIN
    -- 1. Buscar el usuario por email (insensible a mayúsculas/minúsculas y espacios)
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email))
    LIMIT 1;

    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false, 
            'error', 'Usuario no encontrado en auth.users con email: ' || p_email
        );
    END IF;

    -- 2. Normalizar el tier ('pro' o 'controlatodo')
    IF LOWER(COALESCE(p_plan_tier, '')) IN ('controlatodo', 'controla_todo', 'todo') THEN
        v_tier := 'controlatodo';
        v_plan_type := 'Premium';
    ELSIF LOWER(COALESCE(p_plan_tier, '')) = 'lifetime' THEN
        v_tier := 'controlatodo';
        v_plan_type := 'ETERNO';
    ELSE
        v_tier := 'pro';
        v_plan_type := 'Premium';
    END IF;

    -- 3. Calcular fecha de vencimiento (extiende desde la fecha actual de fin si es futura)
    SELECT CASE
               WHEN v_plan_type = 'ETERNO' THEN NULL
               ELSE GREATEST(NOW(), COALESCE(subscription_end_date, NOW())) + (p_months || ' months')::INTERVAL
           END
    INTO v_expires
    FROM public.profiles
    WHERE id = v_user_id;

    -- 4. Actualizar el perfil del cliente como Premium
    UPDATE public.profiles
    SET
        is_premium            = TRUE,
        plan_type             = v_plan_type,
        subscription_tier     = v_tier,
        subscription_end_date = v_expires
    WHERE id = v_user_id;

    -- 5. Cascada para parejas mancomunadas
    SELECT member_user_id INTO v_partner_id
    FROM public.account_members
    WHERE account_owner_id = v_user_id AND status = 'active'
    LIMIT 1;

    IF v_partner_id IS NOT NULL AND v_tier = 'controlatodo' THEN
        UPDATE public.profiles
        SET
            is_premium            = TRUE,
            plan_type             = v_plan_type,
            subscription_tier     = 'controlatodo',
            subscription_end_date = v_expires
        WHERE id = v_partner_id;
    END IF;

    RETURN jsonb_build_object(
        'success',  true,
        'user_id',  v_user_id,
        'email',    p_email,
        'tier',     v_tier,
        'months',   p_months,
        'expires',  v_expires
    );
END;
$$;

-- 3. Permisos de ejecución para el Service Role (usado por Edge Functions)
REVOKE ALL ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO anon;
