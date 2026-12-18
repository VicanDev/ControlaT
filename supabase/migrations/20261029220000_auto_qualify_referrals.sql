-- ==============================================================================
-- CONTROLAT - Auto-calificación de referidos al registrar actividad real
-- ==============================================================================

-- 1. Función trigger para promover referidos de 'pending' a 'qualified'
CREATE OR REPLACE FUNCTION public.fn_auto_qualify_referral()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    -- Si el usuario que creó la transacción o actividad fue referido y está 'pending'
    UPDATE public.referrals
    SET status = 'qualified',
        qualified_at = COALESCE(qualified_at, NOW())
    WHERE referred_user_id = NEW.user_id
      AND status = 'pending';

    RETURN NEW;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_auto_qualify_referral() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_auto_qualify_referral() TO service_role;

-- 2. Trigger en public.transactions (primer gasto/ingreso registrado)
DROP TRIGGER IF EXISTS trg_auto_qualify_referral_on_tx ON public.transactions;
CREATE TRIGGER trg_auto_qualify_referral_on_tx
    AFTER INSERT ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_auto_qualify_referral();

-- 3. Trigger en public.user_daily_activity (actividad diaria registrada)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'user_daily_activity'
    ) THEN
        DROP TRIGGER IF EXISTS trg_auto_qualify_referral_on_activity ON public.user_daily_activity;
        CREATE TRIGGER trg_auto_qualify_referral_on_activity
            AFTER INSERT ON public.user_daily_activity
            FOR EACH ROW
            EXECUTE FUNCTION public.fn_auto_qualify_referral();
    END IF;
END $$;

-- 4. Auto-sanación retrospectiva: calificar inmediatamente a los referidos que ya tengan actividad o transacciones
UPDATE public.referrals r
SET status = 'qualified',
    qualified_at = COALESCE(r.qualified_at, NOW())
WHERE r.status = 'pending'
  AND (
    EXISTS (SELECT 1 FROM public.transactions t WHERE t.user_id = r.referred_user_id)
    OR (
        EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'user_daily_activity'
        ) AND EXISTS (
            SELECT 1 FROM public.user_daily_activity a WHERE a.user_id = r.referred_user_id
        )
    )
  );
