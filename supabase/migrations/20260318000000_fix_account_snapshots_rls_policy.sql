-- =====================================================
-- CONTROLAT - Política RLS faltante para account_snapshots
-- Security Advisor suele marcar: "RLS enabled but no policy" (0008)
-- =====================================================

-- account_snapshots tenía RLS activado desde security_hardening pero sin políticas.
-- Solo service_role (create_monthly_snapshot) escribía; los usuarios no podían leer.
-- Añadimos SELECT para que la app pueda leer snapshots de cuentas propias o familiares.

DROP POLICY IF EXISTS "Users can view family account snapshots" ON public.account_snapshots;

CREATE POLICY "Users can view family account snapshots" ON public.account_snapshots
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.accounts a
        WHERE a.id = account_snapshots.account_id
        AND (
            a.user_id = auth.uid()
            OR a.user_id IN (
                SELECT member_user_id FROM public.account_members WHERE account_owner_id = auth.uid()
                UNION
                SELECT account_owner_id FROM public.account_members WHERE member_user_id = auth.uid()
            )
        )
    )
);

-- INSERT/UPDATE/DELETE quedan solo para service_role (create_monthly_snapshot / cron).
COMMENT ON POLICY "Users can view family account snapshots" ON public.account_snapshots IS 'Lectura de snapshots por usuario o cuenta mancomunada';
