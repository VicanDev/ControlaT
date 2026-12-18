-- =========================================================================
-- CONTROLAT - MIGRACIÓN DEFINITIVA:
-- 1. Trazabilidad 100% de origen de membresías (subscription_source)
-- 2. Periodo de prueba oficial de 14 DÍAS (Plan Pro) sincronizado con la Landing
-- =========================================================================

-- 1. Agregar columna subscription_source en public.profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS subscription_source TEXT DEFAULT 'free';

-- 2. Eliminar posibles restricciones antiguas de texto en tablas
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_type_check;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_tier_check;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS tier_check;
ALTER TABLE public.user_subscriptions DROP CONSTRAINT IF EXISTS user_subscriptions_tier_check;

-- 3. Backfill inicial para clasificar los usuarios existentes
UPDATE public.profiles
SET subscription_source = CASE
    WHEN is_admin = TRUE OR plan_type = 'ETERNO' THEN 'admin_manual'
    WHEN plan_type IN ('Prueba30', 'Prueba14') THEN 'trial'
    WHEN created_at > NOW() - INTERVAL '14 days' AND is_premium = TRUE THEN 'trial'
    WHEN is_premium = TRUE AND (subscription_end_date IS NULL OR subscription_end_date > NOW()) AND subscription_source = 'mercadopago' THEN 'mercadopago'
    WHEN is_premium = TRUE AND (subscription_end_date IS NULL OR subscription_end_date > NOW()) AND (subscription_source IS NULL OR subscription_source = 'free') THEN 'trial'
    ELSE 'free'
END
WHERE subscription_source IS NULL OR subscription_source = 'free';

-- 4. Trigger de Registro Oficial: 14 DÍAS de Plan Pro Gratuito (Prueba14)
CREATE OR REPLACE FUNCTION public.handle_new_user_tier()
RETURNS TRIGGER AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  -- Obtener nombre completo desde metadata de Email o Google Auth
  v_full_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name', 
    NEW.raw_user_meta_data->>'name', 
    ''
  );

  -- Insertar o asegurar perfil con exactamente 14 días de prueba Plan Pro
  INSERT INTO public.profiles (
    id, 
    email, 
    full_name, 
    is_premium, 
    plan_type, 
    subscription_tier,
    subscription_source,
    subscription_end_date, 
    tier
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_full_name,
    true,
    'Prueba14',
    'pro',
    'trial',
    NOW() + INTERVAL '14 days',
    'pro'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = NEW.email,
      full_name = COALESCE(v_full_name, profiles.full_name),
      is_premium = true,
      plan_type = 'Prueba14',
      subscription_tier = 'pro',
      subscription_source = 'trial',
      subscription_end_date = NOW() + INTERVAL '14 days';

  -- Insertar registro de suscripción inicial
  INSERT INTO public.user_subscriptions (
    user_id, 
    tier, 
    status, 
    trial_ends_at, 
    current_period_start
  )
  VALUES (
    NEW.id,
    'pro',
    'trial',
    NOW() + INTERVAL '14 days',
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET tier = 'pro',
      status = 'trial',
      trial_ends_at = NOW() + INTERVAL '14 days',
      current_period_start = NOW();

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Advertencia en handle_new_user_tier: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_tier();

-- 5. Trigger al desvincular de cuenta mancomunada (respetar ventana de 14 días)
CREATE OR REPLACE FUNCTION public.handle_member_removal_premium_reset()
RETURNS TRIGGER AS $$
DECLARE
    v_created_at TIMESTAMPTZ;
    v_trial_end TIMESTAMPTZ;
    v_member_id UUID;
    v_is_admin BOOLEAN;
BEGIN
    v_member_id := OLD.member_user_id;

    IF (TG_OP = 'UPDATE' AND OLD.status = 'active' AND NEW.status = 'removed')
       OR (TG_OP = 'DELETE' AND OLD.status = 'active') THEN

        SELECT is_admin, created_at INTO v_is_admin, v_created_at
        FROM public.profiles
        WHERE id = v_member_id;

        IF v_is_admin = TRUE THEN
            RETURN COALESCE(NEW, OLD);
        END IF;

        IF v_created_at IS NOT NULL THEN
            v_trial_end := v_created_at + INTERVAL '14 days';

            -- Usuario antiguo (+14 días) → Free
            IF v_trial_end <= NOW() THEN
                UPDATE public.profiles
                SET is_premium = FALSE,
                    plan_type = 'Free',
                    subscription_tier = 'basic',
                    subscription_source = 'free',
                    subscription_end_date = NULL
                WHERE id = v_member_id;

            -- Usuario nuevo (en sus 14 días de prueba) → Prueba14 Pro
            ELSE
                UPDATE public.profiles
                SET is_premium = TRUE,
                    plan_type = 'Prueba14',
                    subscription_tier = 'pro',
                    subscription_source = 'trial',
                    subscription_end_date = v_trial_end
                WHERE id = v_member_id;
            END IF;
        ELSE
            UPDATE public.profiles
            SET is_premium = FALSE,
                plan_type = 'Free',
                subscription_tier = 'basic',
                subscription_source = 'free',
                subscription_end_date = NULL
            WHERE id = v_member_id;
        END IF;

    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Actualizar función RPC update_subscription_by_email con p_source
CREATE OR REPLACE FUNCTION public.update_subscription_by_email(
    p_email     TEXT,
    p_plan_tier TEXT DEFAULT 'pro',
    p_months    INT DEFAULT 1,
    p_source    TEXT DEFAULT 'mercadopago'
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
    v_source     TEXT := COALESCE(p_source, 'mercadopago');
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
        v_source := 'free';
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
        subscription_end_date = v_expires,
        subscription_source   = v_source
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
                subscription_end_date = v_expires,
                subscription_source   = 'partner_shared'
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
                    subscription_end_date = NULL,
                    subscription_source   = 'free'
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
        'expires',  v_expires,
        'source',   v_source
    );
END;
$$;

REVOKE ALL ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_subscription_by_email(TEXT, TEXT, INT, TEXT) TO anon;

-- 7. Actualizar función RPC admin_update_user_subscription
CREATE OR REPLACE FUNCTION public.admin_update_user_subscription(
    target_user_id UUID,
    p_tier TEXT,
    p_is_premium BOOLEAN,
    p_plan_type TEXT,
    p_end_date TIMESTAMPTZ DEFAULT NULL,
    p_source TEXT DEFAULT 'admin_manual'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_caller_id    UUID    := auth.uid();
    v_is_admin     BOOLEAN := false;
    v_final_source TEXT;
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

    -- Determinar source según si es premium o básico
    IF NOT p_is_premium OR LOWER(p_tier) = 'basic' THEN
        v_final_source := 'free';
    ELSE
        v_final_source := COALESCE(p_source, 'admin_manual');
    END IF;

    -- 3. Actualizar perfil
    UPDATE public.profiles
    SET
        is_premium            = p_is_premium,
        plan_type             = p_plan_type,
        subscription_tier     = p_tier,
        subscription_end_date = p_end_date,
        subscription_source   = v_final_source
    WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true, 'source', v_final_source);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ, TEXT) TO service_role;
