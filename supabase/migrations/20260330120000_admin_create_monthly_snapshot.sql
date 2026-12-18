-- =====================================================
-- CONTROLAT - Snapshot manual desde panel admin
-- El RPC create_monthly_snapshot solo tiene GRANT a service_role (cron / Edge Functions).
-- Esta envoltura permite a usuarios admin autenticados disparar el mismo cálculo de forma segura.
-- =====================================================

CREATE OR REPLACE FUNCTION public.admin_create_monthly_snapshot(p_snapshot_date DATE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    -- Alineado con acceso a /admin: flag is_admin en profiles (emails legacy solo en cliente).
    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
          AND is_admin = true
    ) THEN
        RAISE EXCEPTION 'Solo administradores pueden generar snapshots manuales';
    END IF;

    RETURN public.create_monthly_snapshot(p_snapshot_date);
END;
$$;

COMMENT ON FUNCTION public.admin_create_monthly_snapshot(DATE) IS
    'Genera/actualiza snapshots mensuales (delega en create_monthly_snapshot). Solo perfiles admin.';

REVOKE ALL ON FUNCTION public.admin_create_monthly_snapshot(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_create_monthly_snapshot(DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_monthly_snapshot(DATE) TO service_role;
