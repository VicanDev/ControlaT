-- ==============================================================================
-- CONTROLAT - Restricción estricta de Invita y Gana (1 vez por cuenta y solo Básico/Pro)
-- ==============================================================================

-- 1. Asegurar tabla referral_reward_claims con constraints adecuados
CREATE TABLE IF NOT EXISTS public.referral_reward_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reward_id TEXT,
    months_claimed INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    meta JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_referral_reward_claims_user_id ON public.referral_reward_claims(user_id);

-- RLS
ALTER TABLE public.referral_reward_claims ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own referral reward claims" ON public.referral_reward_claims;
CREATE POLICY "Users can view own referral reward claims" ON public.referral_reward_claims
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own referral reward claim" ON public.referral_reward_claims;
CREATE POLICY "Users can insert own referral reward claim" ON public.referral_reward_claims
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 2. Función RPC claim_referral_reward con límite estricto de 1 sola vez y solo para Básico / Pro
DROP FUNCTION IF EXISTS public.claim_referral_reward(UUID);

CREATE OR REPLACE FUNCTION public.claim_referral_reward(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_profile RECORD;
    v_has_claimed BOOLEAN;
    v_qualified_count INT;
    v_months_to_add INT := 0;
    v_new_end TIMESTAMPTZ;
    v_claimed_tiers JSONB := '[]'::jsonb;
BEGIN
    -- 1. Obtener perfil
    SELECT id, subscription_tier, plan_type, subscription_end_date, is_premium, is_admin
    INTO v_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'claimed_tiers', '[]'::jsonb,
            'months_added', 0,
            'message', 'Usuario no encontrado.'
        );
    END IF;

    -- 2. Regla: ControlaTodo no participa de Invita y Gana (su nivel es superior)
    IF v_profile.subscription_tier = 'controlatodo' OR v_profile.plan_type = 'ETERNO' OR v_profile.is_admin THEN
        RETURN jsonb_build_object(
            'claimed_tiers', '[]'::jsonb,
            'months_added', 0,
            'message', 'El programa Invita y Gana no aplica para cuentas ControlaTodo ya que cuentan con la suite completa.'
        );
    END IF;

    -- 3. Regla: El premio es de ÚNICA VEZ por cuenta
    SELECT EXISTS (
        SELECT 1 FROM public.referral_reward_claims WHERE user_id = p_user_id
    ) INTO v_has_claimed;

    IF v_has_claimed THEN
        RETURN jsonb_build_object(
            'claimed_tiers', '[]'::jsonb,
            'months_added', 0,
            'message', 'Ya has reclamado tu recompensa de referidos anteriormente. Este beneficio es de única vez por cuenta.'
        );
    END IF;

    -- 4. Contar referidos calificados
    SELECT COUNT(*)
    INTO v_qualified_count
    FROM public.referrals
    WHERE referrer_id = p_user_id
      AND status = 'qualified';

    IF v_qualified_count < 1 THEN
        RETURN jsonb_build_object(
            'claimed_tiers', '[]'::jsonb,
            'months_added', 0,
            'message', 'Aún no tienes referidos calificados para reclamar tu premio. Invita a amigos a registrarse y usar la app.'
        );
    END IF;

    -- 5. Calcular meses según referidos calificados acumulados al momento del canje único
    IF v_qualified_count >= 5 THEN
        v_months_to_add := 6; -- 1 + 2 + 3 meses
        v_claimed_tiers := '[1, 3, 5]'::jsonb;
    ELSIF v_qualified_count >= 3 THEN
        v_months_to_add := 3; -- 1 + 2 meses
        v_claimed_tiers := '[1, 3]'::jsonb;
    ELSE
        v_months_to_add := 1; -- 1 mes
        v_claimed_tiers := '[1]'::jsonb;
    END IF;

    -- 6. Calcular nueva fecha de vencimiento
    IF v_profile.subscription_end_date IS NOT NULL AND v_profile.subscription_end_date > NOW() THEN
        v_new_end := v_profile.subscription_end_date + (v_months_to_add || ' months')::INTERVAL;
    ELSE
        v_new_end := NOW() + (v_months_to_add || ' months')::INTERVAL;
    END IF;

    -- 7. Registrar el reclamo único
    INSERT INTO public.referral_reward_claims (
        user_id,
        reward_id,
        months_claimed,
        meta
    ) VALUES (
        p_user_id,
        'referral_pack_' || v_months_to_add || 'm',
        v_months_to_add,
        jsonb_build_object(
            'qualified_count', v_qualified_count,
            'claimed_tiers', v_claimed_tiers,
            'claimed_at', NOW()
        )
    );

    -- 8. Actualizar perfil a Pro con la nueva vigencia
    UPDATE public.profiles
    SET subscription_tier = 'pro',
        is_premium = true,
        subscription_end_date = v_new_end,
        updated_at = NOW()
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'claimed_tiers', v_claimed_tiers,
        'months_added', v_months_to_add,
        'new_subscription_end', v_new_end,
        'message', '¡Felicidades! Has reclamado ' || v_months_to_add || ' mes' || (CASE WHEN v_months_to_add > 1 THEN 'es' ELSE '' END) || ' de Plan Pro como recompensa única por tus referidos.'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_referral_reward(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral_reward(UUID) TO service_role;
