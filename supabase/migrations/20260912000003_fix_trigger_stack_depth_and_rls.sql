-- =========================================================================
-- CONTROLAT - FIX STACK DEPTH & PROFILES RLS RECURSION
-- 1. Corrige la recursión infinita (stack depth limit exceeded) en el trigger
--    trg_sync_partner_subscription_tier agregando pg_trigger_depth() > 1
--    y filtros IS DISTINCT FROM.
-- 2. Corrige la recursión infinita en la política RLS de profiles usando una
--    función SECURITY DEFINER is_admin().
-- 3. Simplifica admin_update_user_subscription para apoyarse limpiamente en el trigger.
-- =========================================================================

-- 1. FUNCIÓN HELPER SECURITY DEFINER PARA EVITAR RECURSIÓN RLS EN PROFILES
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT COALESCE((SELECT is_admin FROM public.profiles WHERE id = auth.uid()), false);
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon;

-- 2. CORREGIR POLÍTICAS RLS EN PROFILES
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
    public.is_admin() OR auth.uid() = id
)
WITH CHECK (
    public.is_admin() OR auth.uid() = id
);

-- 3. TRIGGER SIMÉTRICO PROTEGIDO CONTRA RECURSIÓN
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
    -- 🛡️ 1. DETENER RECURSIÓN: si ya estamos dentro de un trigger disparado, no volver a encadenar
    IF pg_trigger_depth() > 1 THEN
        RETURN NEW;
    END IF;

    -- 🛡️ 2. Si ninguno de los campos de suscripción cambió de valor, no hacer nada
    IF OLD.is_premium IS NOT DISTINCT FROM NEW.is_premium
       AND OLD.subscription_tier IS NOT DISTINCT FROM NEW.subscription_tier
       AND OLD.plan_type IS NOT DISTINCT FROM NEW.plan_type
       AND OLD.subscription_end_date IS NOT DISTINCT FROM NEW.subscription_end_date THEN
        RETURN NEW;
    END IF;

    -- 3. Buscar al compañero en account_members en ambas direcciones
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
              AND plan_type != 'ETERNO'
              AND (
                  is_premium IS DISTINCT FROM TRUE
                  OR subscription_tier IS DISTINCT FROM 'controlatodo'
                  OR plan_type IS DISTINCT FROM NEW.plan_type
                  OR subscription_end_date IS DISTINCT FROM NEW.subscription_end_date
              );
        ELSE
            -- Verificar si el compañero tiene su propio ControlaTodo activo antes de pasarlo a básico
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
                  AND plan_type != 'ETERNO'
                  AND (
                      is_premium IS DISTINCT FROM FALSE
                      OR subscription_tier IS DISTINCT FROM 'basic'
                      OR plan_type IS DISTINCT FROM 'Free'
                      OR subscription_end_date IS NOT NULL
                  );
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

-- 4. RPC ADMIN DEFINITIVA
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
BEGIN
    -- 1. Validar autenticación
    IF v_caller_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    -- 2. Validar rol de administrador
    SELECT COALESCE(is_admin, false) INTO v_is_admin
    FROM public.profiles
    WHERE id = v_caller_id;

    IF NOT v_is_admin THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado: Tu usuario no tiene rol de administrador.');
    END IF;

    -- 3. Actualizar perfil (el trigger fn_sync_partner_subscription_tier sincronizará la pareja sin bucles)
    UPDATE public.profiles
    SET
        is_premium            = p_is_premium,
        plan_type             = p_plan_type,
        subscription_tier     = p_tier,
        subscription_end_date = p_end_date
    WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ) TO service_role;
