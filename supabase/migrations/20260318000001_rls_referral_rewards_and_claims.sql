-- =====================================================
-- CONTROLAT - RLS para referral_rewards y referral_reward_claims
-- Security Advisor: "RLS Disabled in Public" en ambas tablas
-- =====================================================

-- referral_rewards: catálogo de premios (solo lectura para usuarios)
ALTER TABLE IF EXISTS public.referral_rewards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view referral rewards" ON public.referral_rewards;
CREATE POLICY "Authenticated can view referral rewards" ON public.referral_rewards
FOR SELECT TO authenticated
USING (true);

-- Sin política INSERT/UPDATE/DELETE: solo service_role o RPC SECURITY DEFINER pueden modificar.

COMMENT ON TABLE public.referral_rewards IS 'Catálogo de premios por referidos; RLS: lectura para autenticados.';

-- referral_reward_claims: reclamos por usuario (cada uno ve solo los suyos)
ALTER TABLE IF EXISTS public.referral_reward_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own referral reward claims" ON public.referral_reward_claims;
CREATE POLICY "Users can view own referral reward claims" ON public.referral_reward_claims
FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Permitir INSERT solo cuando el user_id del nuevo registro es el autenticado (p. ej. desde RPC con invoker)
DROP POLICY IF EXISTS "Users can insert own referral reward claim" ON public.referral_reward_claims;
CREATE POLICY "Users can insert own referral reward claim" ON public.referral_reward_claims
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

-- UPDATE/DELETE: sin política para cliente; solo service_role o RPC definer si aplica.

COMMENT ON TABLE public.referral_reward_claims IS 'Reclamos de premios por usuario; RLS: ver e insertar solo los propios.';
