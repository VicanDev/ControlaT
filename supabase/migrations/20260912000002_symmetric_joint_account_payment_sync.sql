-- =========================================================================
-- CONTROLAT - SYMMETRIC JOINT ACCOUNT PAYMENT & TIER SYNC
-- Garantiza de forma 100% simétrica a nivel de Base de Datos que:
-- 1. Si CUALQUIERA DE LOS DOS (Rodrigo o Melissa) paga ControlaTodo,
--    ambos quedan cubiertos y la pareja se activa automáticamente.
-- 2. Si ninguno tiene ControlaTodo activo, la pareja se pausa y cada uno
--    usa su mundo personal.
-- 3. Al reanudar el pago (sin importar quién pague), la unión se reanuda
--    de inmediato sin necesidad de reenviar invitaciones.
-- =========================================================================

-- 1. get_account_family_ids_rpc SIMÉTRICO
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

    -- 1. Buscar si tiene pareja activa en account_members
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

    -- 2. Si tiene pareja, verificar si CUALQUIERA DE LOS DOS tiene plan ControlaTodo activo o ETERNO o Admin
    IF v_partner_id IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id IN (v_user_id, v_partner_id)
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

    -- 3. Si cualquiera de los dos tiene ControlaTodo activo, retornar ambos IDs para compartir vistas.
    -- Si ninguno tiene ControlaTodo, retornar SOLO el propio ID personal.
    IF v_has_active_controlatodo AND v_partner_id IS NOT NULL THEN
        RETURN QUERY SELECT v_partner_id AS family_id UNION SELECT v_user_id AS family_id;
    ELSE
        RETURN QUERY SELECT v_user_id AS family_id;
    END IF;
END;
$$;

-- 2. update_subscription_by_email SIMÉTRICO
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
    v_partner_has_own_plan BOOLEAN := false;
BEGIN
    -- 1. Buscar el usuario por email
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

    -- 4. Actualizar el perfil del pagador
    UPDATE public.profiles
    SET
        is_premium            = (v_tier != 'basic'),
        plan_type             = v_plan_type,
        subscription_tier     = v_tier,
        subscription_end_date = v_expires
    WHERE id = v_user_id;

    -- 5. Manejo de pareja simétrico:
    SELECT 
        CASE 
            WHEN account_owner_id = v_user_id THEN member_user_id 
            ELSE account_owner_id 
        END INTO v_partner_id
    FROM public.account_members
    WHERE (account_owner_id = v_user_id OR member_user_id = v_user_id) AND status = 'active'
    LIMIT 1;

    IF v_partner_id IS NOT NULL THEN
        IF v_tier = 'controlatodo' THEN
            -- Si este usuario compró ControlaTodo, el compañero hereda ControlaTodo de inmediato
            UPDATE public.profiles
            SET
                is_premium            = TRUE,
                plan_type             = v_plan_type,
                subscription_tier     = 'controlatodo',
                subscription_end_date = v_expires
            WHERE id = v_partner_id
              AND is_admin = FALSE
              AND plan_type != 'ETERNO';
        ELSE
            -- Si este usuario pasó a Pro o Basic, verificar si el compañero tiene su propio ControlaTodo activo
            SELECT EXISTS (
                SELECT 1 FROM public.profiles
                WHERE id = v_partner_id
                  AND (
                      is_admin = TRUE 
                      OR plan_type = 'ETERNO'
                      OR (
                          subscription_tier = 'controlatodo'
                          AND (subscription_end_date IS NULL OR subscription_end_date > NOW())
                      )
                  )
            ) INTO v_partner_has_own_plan;

            -- Si el compañero NO tiene su propio plan, vuelve a Básico
            IF NOT v_partner_has_own_plan THEN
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

-- 3. TRIGGER SIMÉTRICO EN PROFILES
CREATE OR REPLACE FUNCTION public.fn_sync_partner_subscription_tier()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_partner_id UUID;
    v_is_new_controlatodo BOOLEAN;
    v_partner_has_controlatodo BOOLEAN;
BEGIN
    -- Buscar al compañero en account_members en ambas direcciones
    FOR v_partner_id IN
        SELECT 
            CASE 
                WHEN account_owner_id = NEW.id THEN member_user_id 
                ELSE account_owner_id 
            END
        FROM public.account_members
        WHERE (account_owner_id = NEW.id OR member_user_id = NEW.id)
          AND status IN ('active', 'accepted')
    LOOP
        v_is_new_controlatodo := (
            NEW.is_admin = TRUE
            OR NEW.plan_type = 'ETERNO'
            OR (
                NEW.is_premium = TRUE
                AND LOWER(COALESCE(NEW.subscription_tier, '')) = 'controlatodo'
                AND (NEW.subscription_end_date IS NULL OR NEW.subscription_end_date > NOW())
            )
        );

        IF v_is_new_controlatodo THEN
            -- Heredar ControlaTodo al compañero
            UPDATE public.profiles
            SET
                is_premium            = TRUE,
                plan_type             = NEW.plan_type,
                subscription_tier     = 'controlatodo',
                subscription_end_date = NEW.subscription_end_date
            WHERE id = v_partner_id
              AND is_admin = FALSE
              AND plan_type != 'ETERNO';
        ELSE
            -- Verificar si el compañero tiene su propio plan antes de ponerlo en básico
            SELECT EXISTS (
                SELECT 1 FROM public.profiles
                WHERE id = v_partner_id
                  AND (
                      is_admin = TRUE 
                      OR plan_type = 'ETERNO'
                      OR (
                          subscription_tier = 'controlatodo'
                          AND (subscription_end_date IS NULL OR subscription_end_date > NOW())
                      )
                  )
            ) INTO v_partner_has_controlatodo;

            IF NOT v_partner_has_controlatodo THEN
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
    END LOOP;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_partner_subscription_tier ON public.profiles;
CREATE TRIGGER trg_sync_partner_subscription_tier
AFTER UPDATE OF is_premium, subscription_tier, plan_type, subscription_end_date ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_partner_subscription_tier();

REVOKE ALL ON FUNCTION public.get_account_family_ids_rpc() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_account_family_ids_rpc() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_account_family_ids_rpc() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_account_family_ids_rpc() TO anon;

REVOKE ALL ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT) TO anon;
