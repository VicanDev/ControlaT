-- =========================================================================
-- CONTROLAT - STRICT CONTROLATODO FOR JOINT ACCOUNTS & PRO DOWNGRADE REVERSION
-- 1. get_account_family_ids_rpc: Solo activa la vista compartida si el titular
--    tiene suscripción activa a 'controlatodo' (o es admin/eterno).
-- 2. update_subscription_by_email: Si el dueño pasa a 'pro' o 'basic', revoca
--    la herencia al invitado (volviéndolo a basic) ya que 'pro' es individual.
-- =========================================================================

-- 1. get_account_family_ids_rpc ESTRICTO
CREATE OR REPLACE FUNCTION public.get_account_family_ids_rpc()
RETURNS SETOF uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_partner_id uuid;
    v_owner_id uuid;
    v_has_active_controlatodo boolean := false;
BEGIN
    -- Si no hay usuario autenticado, retornar vacío
    IF v_user_id IS NULL THEN
        RETURN;
    END IF;

    -- 1. Buscar si tiene pareja activa en account_members e identificar al dueño
    SELECT 
        account_owner_id,
        CASE 
            WHEN account_owner_id = v_user_id THEN member_user_id 
            ELSE account_owner_id 
        END
    INTO v_owner_id, v_partner_id
    FROM public.account_members
    WHERE (account_owner_id = v_user_id OR member_user_id = v_user_id)
      AND status = 'active'
    LIMIT 1;

    -- 2. Si tiene pareja, verificar si el DUEÑO tiene plan ControlaTodo activo o ETERNO o Admin
    IF v_partner_id IS NOT NULL AND v_owner_id IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = v_owner_id
              AND (
                  is_admin = TRUE 
                  OR plan_type = 'ETERNO'
                  OR (
                      subscription_tier = 'controlatodo'
                      AND (subscription_end_date IS NULL OR subscription_end_date > NOW())
                  )
              )
        ) INTO v_has_active_controlatodo;
    END IF;

    -- 3. Si hay plan ControlaTodo activo y pareja, retornar ambos IDs.
    -- Si el dueño tiene Pro o Básico o expiró, retornar SOLO el propio ID personal.
    IF v_has_active_controlatodo AND v_partner_id IS NOT NULL THEN
        RETURN QUERY SELECT v_partner_id AS family_id UNION SELECT v_user_id AS family_id;
    ELSE
        RETURN QUERY SELECT v_user_id AS family_id;
    END IF;
END;
$$;

-- 2. update_subscription_by_email CON REVERSIÓN DE PAREJA AL PASAR A PRO / BÁSICO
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

    -- 2. Normalizar el tier ('pro', 'controlatodo', 'basic')
    IF LOWER(COALESCE(p_plan_tier, '')) IN ('controlatodo', 'controla_todo', 'todo') THEN
        v_tier := 'controlatodo';
        v_plan_type := 'Premium';
    ELSIF LOWER(COALESCE(p_plan_tier, '')) = 'lifetime' THEN
        v_tier := 'controlatodo';
        v_plan_type := 'ETERNO';
    ELSIF LOWER(COALESCE(p_plan_tier, '')) IN ('basic', 'free', 'cancel') THEN
        v_tier := 'basic';
        v_plan_type := 'Free';
    ELSE
        v_tier := 'pro';
        v_plan_type := 'Premium';
    END IF;

    -- 3. Calcular fecha de vencimiento
    IF v_tier = 'basic' THEN
        v_expires := NULL;
    ELSIF v_plan_type = 'ETERNO' THEN
        v_expires := NULL;
    ELSE
        SELECT GREATEST(NOW(), COALESCE(subscription_end_date, NOW())) + (p_months || ' months')::INTERVAL
        INTO v_expires
        FROM public.profiles
        WHERE id = v_user_id;
    END IF;

    -- 4. Actualizar el perfil del titular
    UPDATE public.profiles
    SET
        is_premium            = (v_tier != 'basic'),
        plan_type             = v_plan_type,
        subscription_tier     = v_tier,
        subscription_end_date = v_expires
    WHERE id = v_user_id;

    -- 5. Manejo de cascada para el miembro invitado de la pareja:
    SELECT member_user_id INTO v_partner_id
    FROM public.account_members
    WHERE account_owner_id = v_user_id AND status = 'active'
    LIMIT 1;

    IF v_partner_id IS NOT NULL THEN
        IF v_tier = 'controlatodo' THEN
            -- Hereda ControlaTodo
            UPDATE public.profiles
            SET
                is_premium            = TRUE,
                plan_type             = v_plan_type,
                subscription_tier     = 'controlatodo',
                subscription_end_date = v_expires
            WHERE id = v_partner_id;
        ELSE
            -- El dueño es Pro o Básico: Pro es individual, el invitado vuelve a Basic
            UPDATE public.profiles
            SET
                is_premium            = FALSE,
                plan_type             = 'Free',
                subscription_tier     = 'basic',
                subscription_end_date = NULL
            WHERE id = v_partner_id
              AND is_admin = FALSE
              AND plan_type != 'ETERNO';
        END IF;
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

REVOKE ALL ON FUNCTION public.get_account_family_ids_rpc() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_account_family_ids_rpc() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_family_ids_rpc() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_account_family_ids_rpc() TO anon;

REVOKE ALL ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO anon;
