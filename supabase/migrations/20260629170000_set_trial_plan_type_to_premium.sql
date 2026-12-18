-- =========================================================================
-- CORRECCIÓN DEL TIPO DE PLAN: Cambiar 'free' por 'premium' en Cuentas Activas
-- Ejecutar en el SQL Editor de Supabase
-- =========================================================================

-- 1. Actualizar de inmediato las cuentas que tienen Premium activo para que su plan_type sea 'premium'
UPDATE public.profiles
SET plan_type = 'premium'
WHERE is_premium = TRUE;

-- 2. Modificar el disparador de registro (handle_new_user_tier) para que asigne 'premium'
-- a los nuevos usuarios durante sus 30 días de prueba.
CREATE OR REPLACE FUNCTION public.handle_new_user_tier()
RETURNS TRIGGER AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');

  -- Creamos el perfil con plan_type = 'premium' durante la prueba
  INSERT INTO public.profiles (id, email, full_name, is_premium, plan_type, subscription_end_date, tier)
  VALUES (
    NEW.id, 
    NEW.email, 
    v_full_name,
    true, 
    'premium', 
    NOW() + INTERVAL '30 days',
    'premium'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = NEW.email,
      full_name = COALESCE(v_full_name, profiles.full_name),
      is_premium = true,
      plan_type = 'premium',
      subscription_end_date = NOW() + INTERVAL '30 days',
      tier = 'premium';
  
  -- Sincronizar en user_subscriptions
  INSERT INTO public.user_subscriptions (user_id, tier, status, trial_ends_at, current_period_start)
  VALUES (
    NEW.id, 
    'premium', 
    'trial',
    NOW() + INTERVAL '30 days',
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET tier = 'premium',
      status = 'trial',
      trial_ends_at = NOW() + INTERVAL '30 days',
      current_period_start = NOW();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Actualizar el trigger de desvinculación (handle_member_removal_premium_reset)
-- para que cuando le devuelva el periodo de prueba restante, le ponga plan_type = 'premium'
CREATE OR REPLACE FUNCTION public.handle_member_removal_premium_reset()
RETURNS TRIGGER AS $$
DECLARE
    v_created_at TIMESTAMPTZ;
    v_trial_end TIMESTAMPTZ;
    v_member_id UUID;
BEGIN
    v_member_id := OLD.member_user_id;

    IF (TG_OP = 'UPDATE' AND OLD.status = 'active' AND NEW.status = 'removed') 
       OR (TG_OP = 'DELETE' AND OLD.status = 'active') THEN
        
        SELECT created_at INTO v_created_at 
        FROM public.profiles 
        WHERE id = v_member_id;

        IF v_created_at IS NOT NULL THEN
            v_trial_end := v_created_at + INTERVAL '30 days';
            
            -- Si ya expiró (Usuario Antiguo): plan_type = 'free' y sin premium
            IF v_trial_end <= NOW() THEN
                UPDATE public.profiles
                SET is_premium = FALSE,
                    plan_type = 'free',
                    subscription_end_date = NULL
                WHERE id = v_member_id;
            -- Si es nuevo: Le devolvemos su prueba con plan_type = 'premium'
            ELSE
                UPDATE public.profiles
                SET is_premium = TRUE,
                    plan_type = 'premium',
                    subscription_end_date = v_trial_end
                WHERE id = v_member_id;
            END IF;
        ELSE
            UPDATE public.profiles
            SET is_premium = FALSE,
                plan_type = 'free',
                subscription_end_date = NULL
            WHERE id = v_member_id;
        END IF;
          
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
BEGIN
    RAISE NOTICE '¡Actualización de tipo de plan a PREMIUM aplicada con éxito!';
END $$;
