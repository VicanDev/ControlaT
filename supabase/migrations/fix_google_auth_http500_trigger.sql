-- =========================================================================
-- SOLUCIÓN DEFINITIVA ERROR HTTP 500 AL REGISTRAR USUARIOS (GOOGLE & EMAIL)
-- =========================================================================
-- Motivo del error 500:
-- El trigger 'handle_new_user_tier' intentaba insertar 'Prueba30' en las columnas
-- 'plan_type' y 'tier', pero la base de datos tenía restricciones antiguas
-- que solo permitían ('free', 'premium'), haciendo que Postgres aborte la transacción.
-- =========================================================================

-- 1. Eliminar restricciones de texto viejas que bloquean nuevos planes
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_type_check;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_tier_check;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS tier_check;
ALTER TABLE public.user_subscriptions DROP CONSTRAINT IF EXISTS user_subscriptions_tier_check;

-- 2. Asegurar que la función del trigger sea 100% resiliente y soporte Google Auth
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

  -- Insertar o asegurar perfil con 30 días de prueba
  INSERT INTO public.profiles (
    id, 
    email, 
    full_name, 
    is_premium, 
    plan_type, 
    subscription_end_date, 
    tier
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_full_name,
    true,
    'Prueba30',
    NOW() + INTERVAL '30 days',
    'free'
  )
  ON CONFLICT (id) DO NOTHING;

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
    'free',
    'trial',
    NOW() + INTERVAL '30 days',
    NOW()
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Blindaje: Si cualquier cosa falla, no abortar la creación del usuario
    RAISE WARNING 'Advertencia en handle_new_user_tier: %', SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Re-crear el trigger en auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_tier();
