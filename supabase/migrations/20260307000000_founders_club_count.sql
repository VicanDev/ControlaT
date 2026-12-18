-- =====================================================
-- CONTROLAT - Founders Club: Conteo de suscriptores PRO
-- Para módulo de ofertas (banner de urgencia, sold out)
-- =====================================================

CREATE OR REPLACE FUNCTION public.count_pro_subscribers()
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT COUNT(*)::INTEGER
    FROM public.profiles
    WHERE plan_type IN ('monthly', 'lifetime', 'premium')
      AND (
        subscription_end_date IS NULL
        OR subscription_end_date > NOW()
      );
$$;

COMMENT ON FUNCTION public.count_pro_subscribers() IS 'Cuenta suscriptores PRO activos (monthly/lifetime/premium). Para Founders Club.';

-- Permitir a anon y authenticated (pricing/landing pueden ser públicos)
GRANT EXECUTE ON FUNCTION public.count_pro_subscribers() TO anon;
GRANT EXECUTE ON FUNCTION public.count_pro_subscribers() TO authenticated;
