-- =====================================================
-- CONTROLAT - Auditoría de snapshots (solo admin)
-- Resumen por fecha de snapshot: cuántas cuentas tienen fila y última escritura.
-- =====================================================

CREATE OR REPLACE FUNCTION public.admin_snapshot_audit_summary()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND is_admin = true
    ) THEN
        RAISE EXCEPTION 'Solo administradores pueden ver la auditoría de snapshots';
    END IF;

    RETURN COALESCE(
        (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'snapshot_date', g.snapshot_date::text,
                    'accounts_with_snapshot', g.cnt,
                    'last_updated_at', g.last_upd::text
                )
                ORDER BY g.snapshot_date DESC
            )
            FROM (
                SELECT
                    snapshot_date,
                    COUNT(*)::int AS cnt,
                    MAX(updated_at) AS last_upd
                FROM public.account_snapshots
                GROUP BY snapshot_date
                ORDER BY snapshot_date DESC
                LIMIT 48
            ) g
        ),
        '[]'::jsonb
    );
END;
$$;

COMMENT ON FUNCTION public.admin_snapshot_audit_summary() IS
    'Lista fechas de snapshot con conteo de cuentas y max(updated_at). Solo is_admin.';

REVOKE ALL ON FUNCTION public.admin_snapshot_audit_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_snapshot_audit_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_snapshot_audit_summary() TO service_role;
