-- Migration: 20260909000000_secure_joint_account_active_plan.sql
-- Description: Asegura que la visibilidad compartida entre parejas (Cuentas Mancomunadas)
-- solo se active si alguno de los miembros tiene un Plan ControlaTodo activo (o admin/eterno/prueba).
-- Si ambos son Plan Básico o expiró la suscripción, cada uno solo ve sus propios datos (privacidad y protección del modelo de suscripción).

CREATE OR REPLACE FUNCTION public.get_account_family_ids_rpc()
RETURNS SETOF uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_partner_id uuid;
    v_has_active_plan boolean := false;
BEGIN
    -- Si no hay usuario autenticado, retornar vacío
    IF v_user_id IS NULL THEN
        RETURN;
    END IF;

    -- 1. Buscar si tiene pareja activa en account_members
    SELECT 
        CASE 
            WHEN account_owner_id = v_user_id THEN member_user_id 
            ELSE account_owner_id 
        END INTO v_partner_id
    FROM public.account_members
    WHERE (account_owner_id = v_user_id OR member_user_id = v_user_id)
      AND status = 'active'
    LIMIT 1;

    -- 2. Si tiene pareja, verificar si alguno de los miembros (o el titular) tiene plan activo
    IF v_partner_id IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id IN (v_user_id, v_partner_id)
              AND (
                  is_admin = TRUE 
                  OR plan_type = 'ETERNO'
                  OR (
                      (is_premium = TRUE OR plan_type IN ('Premium', 'Prueba30', 'Prueba14', 'controlatodo'))
                      AND (subscription_end_date IS NULL OR subscription_end_date > NOW())
                  )
              )
        ) INTO v_has_active_plan;
    END IF;

    -- 3. Si hay plan activo y pareja, retornar ambos. Si no, retornar SOLO el propio ID.
    IF v_has_active_plan AND v_partner_id IS NOT NULL THEN
        RETURN QUERY SELECT v_partner_id AS family_id UNION SELECT v_user_id AS family_id;
    ELSE
        RETURN QUERY SELECT v_user_id AS family_id;
    END IF;
END;
$$;
