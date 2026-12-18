-- =========================================================================
-- CONTROLAT - ADMIN UPDATE USER SUBSCRIPTION (RPC + RLS POLICY)
-- Seguridad dinámica basada en roles (is_admin = true en public.profiles)
-- =========================================================================

-- 1. Asegurar que las columnas existan en la tabla profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_tier TEXT DEFAULT 'basic';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Función RPC con SECURITY DEFINER (valida dinámicamente is_admin = true)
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
    -- 1. Validar que el llamante esté autenticado
    IF v_caller_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
    END IF;

    -- 2. Validar dinámicamente que el usuario tenga rol de Administrador en su perfil
    SELECT COALESCE(is_admin, false) INTO v_is_admin
    FROM public.profiles
    WHERE id = v_caller_id;

    IF NOT v_is_admin THEN
        RETURN jsonb_build_object('success', false, 'error', 'Acceso denegado: Tu usuario no tiene rol de administrador (is_admin = true).');
    END IF;

    -- 3. Actualizar el perfil del usuario destino (columnas garantizadas)
    UPDATE public.profiles
    SET
        is_premium = p_is_premium,
        plan_type = p_plan_type,
        subscription_tier = p_tier,
        subscription_end_date = p_end_date
    WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Permisos de ejecución
REVOKE ALL ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_subscription(UUID, TEXT, BOOLEAN, TEXT, TIMESTAMPTZ) TO authenticated;

-- 3. Política RLS dinámica para que cualquier administrador pueda actualizar profiles
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true
    )
);
