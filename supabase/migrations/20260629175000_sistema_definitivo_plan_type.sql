-- =========================================================================
-- SISTEMA DEFINITIVO DE TIPOS DE PLAN
-- plan_type: Prueba30 | Premium | Free | ETERNO
-- =========================================================================
-- EJECUTAR EN EL SQL EDITOR DE SUPABASE
-- =========================================================================

-- ===========================================================
-- PASO 1: HABILITAR pg_cron (gratuito en Supabase)
-- ===========================================================
CREATE EXTENSION IF NOT EXISTS pg_cron;
GRANT USAGE ON SCHEMA cron TO postgres;

-- ===========================================================
-- PASO 2: BACKFILL - Clasificar todos los usuarios existentes
-- ===========================================================

-- 2.1 Primero: Admins → ETERNO (tienen prioridad absoluta)
UPDATE public.profiles
SET plan_type = 'ETERNO',
    is_premium = TRUE,
    subscription_end_date = NULL
WHERE is_admin = TRUE;

-- 2.2 Parejas activas de admins → también ETERNO
UPDATE public.profiles
SET plan_type = 'ETERNO',
    is_premium = TRUE,
    subscription_end_date = NULL
WHERE id IN (
    -- Miembros cuyo dueño de cuenta es admin
    SELECT am.member_user_id
    FROM public.account_members am
    JOIN public.profiles p ON p.id = am.account_owner_id
    WHERE am.status = 'active' AND p.is_admin = TRUE
    UNION
    -- Dueños de cuenta cuyo miembro es admin
    SELECT am.account_owner_id
    FROM public.account_members am
    JOIN public.profiles p ON p.id = am.member_user_id
    WHERE am.status = 'active' AND p.is_admin = TRUE
)
AND plan_type != 'ETERNO'; -- No re-procesar admins ya marcados

-- 2.3 Usuarios nuevos (creados hace menos de 30 días), no admin → Prueba30
UPDATE public.profiles
SET plan_type = 'Prueba30',
    is_premium = TRUE,
    subscription_end_date = created_at + INTERVAL '30 days'
WHERE plan_type != 'ETERNO'
  AND created_at > NOW() - INTERVAL '30 days'
  AND (is_admin = FALSE OR is_admin IS NULL);

-- 2.4 Usuarios con plan pagado activo (31+ días de antigüedad, premium aún vigente) → Premium
UPDATE public.profiles
SET plan_type = 'Premium'
WHERE plan_type != 'ETERNO'
  AND plan_type != 'Prueba30'
  AND is_premium = TRUE
  AND subscription_end_date > NOW()
  AND created_at <= NOW() - INTERVAL '30 days'
  AND (is_admin = FALSE OR is_admin IS NULL);

-- 2.5 Usuarios mancomunados activos heredando premium de pareja (que no sean admin) → Premium
UPDATE public.profiles
SET plan_type = 'Premium',
    is_premium = TRUE
WHERE id IN (
    SELECT am.member_user_id
    FROM public.account_members am
    JOIN public.profiles owner ON owner.id = am.account_owner_id
    WHERE am.status = 'active'
      AND owner.plan_type IN ('Premium', 'Prueba30', 'ETERNO')
      AND owner.is_premium = TRUE
    UNION
    SELECT am.account_owner_id
    FROM public.account_members am
    JOIN public.profiles mem ON mem.id = am.member_user_id
    WHERE am.status = 'active'
      AND mem.plan_type IN ('Premium', 'Prueba30', 'ETERNO')
      AND mem.is_premium = TRUE
)
AND plan_type NOT IN ('ETERNO', 'Premium', 'Prueba30')
AND (is_admin = FALSE OR is_admin IS NULL);

-- 2.6 Todos los demás (sin premium activo, 31+ días) → Free
UPDATE public.profiles
SET plan_type = 'Free',
    is_premium = FALSE,
    subscription_end_date = NULL
WHERE plan_type NOT IN ('ETERNO', 'Premium', 'Prueba30')
  AND (is_premium = FALSE OR subscription_end_date IS NULL OR subscription_end_date <= NOW())
  AND created_at <= NOW() - INTERVAL '30 days'
  AND (is_admin = FALSE OR is_admin IS NULL);

-- ===========================================================
-- PASO 3: ACTUALIZAR TRIGGER de Registro de Nuevos Usuarios
-- ===========================================================
CREATE OR REPLACE FUNCTION public.handle_new_user_tier()
RETURNS TRIGGER AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');

  INSERT INTO public.profiles (id, email, full_name, is_premium, plan_type, subscription_end_date, tier)
  VALUES (
    NEW.id,
    NEW.email,
    v_full_name,
    true,
    'Prueba30',
    NOW() + INTERVAL '30 days',
    'Prueba30'
  )
  ON CONFLICT (id) DO NOTHING; -- NO actualizar si ya existe (evita el bug del tutorial)

  INSERT INTO public.user_subscriptions (user_id, tier, status, trial_ends_at, current_period_start)
  VALUES (
    NEW.id,
    'Prueba30',
    'trial',
    NOW() + INTERVAL '30 days',
    NOW()
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Asegurarse de que el trigger esté activo
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_tier();

-- ===========================================================
-- PASO 4: ACTUALIZAR TRIGGER de Desvinculación de Pareja
-- ===========================================================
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

        -- Los admins no se tocan nunca
        SELECT is_admin, created_at INTO v_is_admin, v_created_at
        FROM public.profiles
        WHERE id = v_member_id;

        IF v_is_admin = TRUE THEN
            RETURN COALESCE(NEW, OLD);
        END IF;

        IF v_created_at IS NOT NULL THEN
            v_trial_end := v_created_at + INTERVAL '30 days';

            -- Usuario antiguo (31+ días) → Free
            IF v_trial_end <= NOW() THEN
                UPDATE public.profiles
                SET is_premium = FALSE,
                    plan_type = 'Free',
                    subscription_end_date = NULL
                WHERE id = v_member_id;

            -- Usuario nuevo (en sus 30 días de prueba) → Prueba30
            ELSE
                UPDATE public.profiles
                SET is_premium = TRUE,
                    plan_type = 'Prueba30',
                    subscription_end_date = v_trial_end
                WHERE id = v_member_id;
            END IF;
        ELSE
            UPDATE public.profiles
            SET is_premium = FALSE,
                plan_type = 'Free',
                subscription_end_date = NULL
            WHERE id = v_member_id;
        END IF;

    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_member_removal_premium_reset ON public.account_members;
CREATE TRIGGER tr_member_removal_premium_reset
AFTER UPDATE OR DELETE ON public.account_members
FOR EACH ROW
EXECUTE FUNCTION public.handle_member_removal_premium_reset();

-- ===========================================================
-- PASO 5: NUEVO TRIGGER - Al unirse a cuenta mancomunada
-- ===========================================================
CREATE OR REPLACE FUNCTION public.handle_member_join_plan_inherit()
RETURNS TRIGGER AS $$
DECLARE
    v_owner_is_admin BOOLEAN;
    v_owner_plan TEXT;
    v_member_is_admin BOOLEAN;
BEGIN
    -- Solo actuar cuando se inserta un miembro activo o su status pasa a 'active'
    IF NOT (
        (TG_OP = 'INSERT' AND NEW.status = 'active')
        OR (TG_OP = 'UPDATE' AND NEW.status = 'active' AND OLD.status != 'active')
    ) THEN
        RETURN NEW;
    END IF;

    -- Obtener info del dueño de la cuenta
    SELECT plan_type, is_admin INTO v_owner_plan, v_owner_is_admin
    FROM public.profiles WHERE id = NEW.account_owner_id;

    -- Obtener si el miembro es admin
    SELECT is_admin INTO v_member_is_admin
    FROM public.profiles WHERE id = NEW.member_user_id;

    -- Si cualquiera de los dos es admin → AMBOS se vuelven ETERNO
    IF v_owner_is_admin = TRUE OR v_member_is_admin = TRUE THEN
        UPDATE public.profiles
        SET plan_type = 'ETERNO', is_premium = TRUE, subscription_end_date = NULL
        WHERE id IN (NEW.account_owner_id, NEW.member_user_id);
        RETURN NEW;
    END IF;

    -- Si el dueño tiene Premium/Prueba30 → el miembro hereda Premium
    IF v_owner_plan IN ('Premium', 'Prueba30') THEN
        UPDATE public.profiles
        SET plan_type = 'Premium', is_premium = TRUE
        WHERE id = NEW.member_user_id
          AND (is_admin = FALSE OR is_admin IS NULL);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_member_join_plan_inherit ON public.account_members;
CREATE TRIGGER tr_member_join_plan_inherit
AFTER INSERT OR UPDATE OF status ON public.account_members
FOR EACH ROW
EXECUTE FUNCTION public.handle_member_join_plan_inherit();

-- ===========================================================
-- PASO 6: CRON JOB NOCTURNO (Gratuito con pg_cron)
-- Convierte Prueba30 expirados en Free cada noche a las 2AM UTC
-- ===========================================================
SELECT cron.unschedule('expire-prueba30-nightly') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'expire-prueba30-nightly'
);

SELECT cron.schedule(
    'expire-prueba30-nightly',
    '0 2 * * *',
    $$
    UPDATE public.profiles
    SET plan_type = 'Free',
        is_premium = FALSE,
        subscription_end_date = NULL
    WHERE plan_type = 'Prueba30'
      AND subscription_end_date <= NOW()
      AND (is_admin = FALSE OR is_admin IS NULL);
    $$
);

-- ===========================================================
-- VERIFICACIÓN FINAL
-- ===========================================================
DO $$
DECLARE
    c_eterno INT; c_premium INT; c_prueba INT; c_free INT;
BEGIN
    SELECT COUNT(*) INTO c_eterno  FROM public.profiles WHERE plan_type = 'ETERNO';
    SELECT COUNT(*) INTO c_premium FROM public.profiles WHERE plan_type = 'Premium';
    SELECT COUNT(*) INTO c_prueba  FROM public.profiles WHERE plan_type = 'Prueba30';
    SELECT COUNT(*) INTO c_free    FROM public.profiles WHERE plan_type = 'Free';
    RAISE NOTICE '✅ Sistema de planes aplicado:';
    RAISE NOTICE '   ETERNO:   % usuarios', c_eterno;
    RAISE NOTICE '   Premium:  % usuarios', c_premium;
    RAISE NOTICE '   Prueba30: % usuarios', c_prueba;
    RAISE NOTICE '   Free:     % usuarios', c_free;
END $$;
