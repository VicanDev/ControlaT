-- =========================================================================
-- MIGRACIÓN DE LIMPIEZA MASIVA: Corrección de Premium Zombis en Producción
-- Ejecutar en el SQL Editor de Supabase
-- =========================================================================

-- PARTE 1: Apagar Premium a todos los usuarios antiguos que ya no están vinculados
-- y cuyo periodo de prueba de 30 días ya expiró.
UPDATE public.profiles
SET is_premium = FALSE,
    plan_type = 'free',
    subscription_end_date = NULL
WHERE plan_type = 'free'
  AND is_premium = TRUE
  AND (created_at + INTERVAL '30 days') <= NOW()
  AND NOT EXISTS (
      SELECT 1 
      FROM public.account_members 
      WHERE (account_owner_id = id OR member_user_id = id) 
        AND status = 'active'
  );

-- PARTE 2: Corregir la fecha de expiración de usuarios nuevos que no están vinculados,
-- devolviéndoles su fecha de prueba de 30 días real (eliminando los 180 días inflados).
UPDATE public.profiles
SET is_premium = TRUE,
    plan_type = 'free',
    subscription_end_date = created_at + INTERVAL '30 days'
WHERE plan_type = 'free'
  AND (created_at + INTERVAL '30 days') > NOW()
  AND NOT EXISTS (
      SELECT 1 
      FROM public.account_members 
      WHERE (account_owner_id = id OR member_user_id = id) 
        AND status = 'active'
  );

DO $$
DECLARE
    v_rows_part1 INT;
    v_rows_part2 INT;
BEGIN
    GET DIAGNOSTICS v_rows_part1 = ROW_COUNT;
    RAISE NOTICE 'Limpieza completa. Usuarios antiguos corregidos: %, Usuarios nuevos ajustados: %', v_rows_part1, v_rows_part2;
END $$;
